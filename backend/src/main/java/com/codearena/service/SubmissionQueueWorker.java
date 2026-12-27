package com.codearena.service;

import com.codearena.config.SubmissionQueueProperties;
import com.codearena.entity.ExecutionActiveLease;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.exception.ExecutionTransientException;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.service.ProviderExecutionCoordinator.AcquiredLease;
import com.codearena.service.SubmissionQueueService.ClaimedJobSnapshot;
import com.codearena.service.execution.CodeExecutionService;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import jakarta.annotation.PreDestroy;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Bounded background dispatcher pulling durable queued submissions from TiDB while enforcing:
 * <ul>
 *   <li>Shared cross-replica concurrency leases via {@link ProviderExecutionCoordinator}</li>
 *   <li>Exact per-test-case RPM deduction right before each outbound {@code POST /submissions}</li>
 *   <li>Per-claim UUID fencing tokens on every state transition and lease-renewal heartbeat</li>
 * </ul>
 */
@Component
@ConditionalOnProperty(prefix = "app.execution.queue", name = "worker-enabled", havingValue = "true", matchIfMissing = false)
public class SubmissionQueueWorker {

	private static final Logger log = LoggerFactory.getLogger(SubmissionQueueWorker.class);

	private final String workerNodeId = "node-" + UUID.randomUUID().toString().substring(0, 8);
	private final SubmissionQueueService queueService;
	private final ProviderExecutionCoordinator providerCoordinator;
	private final CodeExecutionService codeExecutionService;
	private final SubmissionQueueProperties properties;
	private final ExecutorService executorService;
	private final ScheduledExecutorService heartbeatExecutor;

	public SubmissionQueueWorker(
			SubmissionQueueService queueService,
			ProviderExecutionCoordinator providerCoordinator,
			CodeExecutionService codeExecutionService,
			SubmissionQueueProperties properties
	) {
		this.queueService = queueService;
		this.providerCoordinator = providerCoordinator;
		this.codeExecutionService = codeExecutionService;
		this.properties = properties;
		int poolSize = Math.max(1, properties.getMaxSubmitConcurrency());
		this.executorService = new ThreadPoolExecutor(
				poolSize,
				poolSize,
				60L,
				TimeUnit.SECONDS,
				new LinkedBlockingQueue<>(Math.max(4, poolSize * 2)),
				r -> {
					Thread t = new Thread(r, "submission-worker");
					t.setDaemon(true);
					return t;
				},
				new ThreadPoolExecutor.AbortPolicy()
		);
		this.heartbeatExecutor = Executors.newSingleThreadScheduledExecutor(r -> {
			Thread t = new Thread(r, "submission-lease-heartbeat");
			t.setDaemon(true);
			return t;
		});
	}

	@Scheduled(fixedDelayString = "${app.execution.queue.worker-interval-ms:500}")
	public void dispatchAvailableJobs() {
		try {
			int batchLimit = Math.max(1, properties.getWorkerBatchSize());
			for (int i = 0; i < batchLimit; i++) {
				Optional<AcquiredLease> leaseOpt = providerCoordinator.tryAcquireConcurrencyLease(
						ExecutionActiveLease.SLOT_SUBMIT,
						workerNodeId
				);
				if (leaseOpt.isEmpty()) {
					return;
				}
				AcquiredLease providerLease = leaseOpt.get();
				Optional<ClaimedJobSnapshot> claimedOpt;
				try {
					claimedOpt = queueService.claimNextJob(workerNodeId);
				} catch (RuntimeException ex) {
					providerCoordinator.release(providerLease.leaseId());
					throw ex;
				}

				if (claimedOpt.isEmpty()) {
					providerCoordinator.release(providerLease.leaseId());
					return;
				}

				ClaimedJobSnapshot claimed = claimedOpt.get();
				try {
					executorService.execute(() -> processClaimedJob(claimed, providerLease.leaseId()));
				} catch (RejectedExecutionException ex) {
					providerCoordinator.release(providerLease.leaseId());
					queueService.handleRetryableFailure(
							claimed.jobId(),
							claimed.leaseToken(),
							claimed.attemptCount(),
							claimed.maxAttempts(),
							claimed.rateLimitRetries(),
							claimed.maxRateLimitRetries(),
							2L,
							false,
							"Execution worker is currently saturated; retrying shortly."
					);
					return;
				}
			}
		} catch (RuntimeException ex) {
			log.warn("Submission queue dispatch tick encountered an error: {}", ex.getClass().getSimpleName());
		}
	}

	@Scheduled(fixedDelay = 15_000L, initialDelay = 5_000L)
	public void recoverStaleLeases() {
		try {
			int recovered = queueService.recoverExpiredLeases();
			if (recovered > 0) {
				log.info("Recovered {} expired submission job lease(s).", recovered);
			}
		} catch (RuntimeException ex) {
			log.warn("Expired lease recovery tick encountered an error: {}", ex.getClass().getSimpleName());
		}
	}

	private void processClaimedJob(ClaimedJobSnapshot job, String providerLeaseId) {
		long heartbeatSeconds = Math.max(5L, properties.getLeaseDurationSeconds() / 3L);
		ScheduledFuture<?> heartbeat = heartbeatExecutor.scheduleAtFixedRate(
				() -> {
					try {
						boolean renewedJob = queueService.renewJobLease(job.jobId(), job.leaseToken());
						if (renewedJob) {
							providerCoordinator.renewLease(providerLeaseId, ExecutionActiveLease.SLOT_SUBMIT);
						}
					} catch (RuntimeException ex) {
						log.debug("Lease heartbeat skipped for job {}: {}", job.jobId(), ex.getClass().getSimpleName());
					}
				},
				heartbeatSeconds,
				heartbeatSeconds,
				TimeUnit.SECONDS
		);

		try {
			ExecutionLanguage language = codeExecutionService.validateAndParseLanguage(job.language());
			// Deduct 1 RPM unit right before each outbound POST /submissions (never for poll GETs).
			ExecutionResult result = codeExecutionService.execute(
					job.problemSlug(),
					language,
					job.sourceCode(),
					job.testCases(),
					providerCoordinator::consumeRpmUnitOrThrow
			);
			queueService.finalizeCompletedJob(
					job.jobId(),
					job.leaseToken(),
					language,
					result,
					job.testCases().size()
			);
		} catch (ExecutionRateLimitedException ex) {
			queueService.handleRetryableFailure(
					job.jobId(),
					job.leaseToken(),
					job.attemptCount(),
					job.maxAttempts(),
					job.rateLimitRetries(),
					job.maxRateLimitRetries(),
					ex.getRetryAfterSeconds(),
					true,
					ex.getMessage()
			);
		} catch (ExecutionTransientException ex) {
			queueService.handleRetryableFailure(
					job.jobId(),
					job.leaseToken(),
					job.attemptCount(),
					job.maxAttempts(),
					job.rateLimitRetries(),
					job.maxRateLimitRetries(),
					0L,
					false,
					ex.getMessage()
			);
		} catch (ExecutionUnavailableException | IllegalArgumentException ex) {
			queueService.markUnavailable(job.jobId(), job.leaseToken(), ex.getMessage());
		} catch (RuntimeException ex) {
			log.warn("Unexpected error processing submission job {}: {}", job.jobId(), ex.getClass().getSimpleName());
			queueService.markUnavailable(
					job.jobId(),
					job.leaseToken(),
					"Code execution encountered an unexpected error. Please try again."
			);
		} finally {
			heartbeat.cancel(false);
			providerCoordinator.release(providerLeaseId);
		}
	}

	@PreDestroy
	public void shutdown() {
		heartbeatExecutor.shutdownNow();
		executorService.shutdown();
		try {
			if (!executorService.awaitTermination(10, TimeUnit.SECONDS)) {
				executorService.shutdownNow();
			}
		} catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			executorService.shutdownNow();
		}
	}
}
