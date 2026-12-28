package com.codearena.service;

import com.codearena.config.Judge0Properties;
import com.codearena.config.SubmissionQueueProperties;
import com.codearena.dto.CodeExecutionRequest;
import com.codearena.dto.SubmissionJobResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.ExecutionActiveLease;
import com.codearena.entity.ExecutionProviderState;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.SubmissionJob;
import com.codearena.entity.SubmissionJobStatus;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.TestCase;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ExecutionActiveLeaseRepository;
import com.codearena.repository.ExecutionProviderStateRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.SubmissionJobRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.ProviderExecutionCoordinator.AcquiredLease;
import com.codearena.service.SubmissionQueueService.ClaimedJobSnapshot;
import com.codearena.service.execution.CodeExecutionService;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import com.codearena.service.execution.Judge0StatusMapper;
import com.codearena.service.execution.MockCodeExecutionEngine;
import com.codearena.service.execution.TestCaseExecutionResult;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import({
		SubmissionQueueIntegrationTest.TestConfig.class,
		SubmissionPersistenceService.class,
		ProviderExecutionCoordinator.class,
		SubmissionQueueService.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_queue_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"judge0.enabled=true",
		"app.execution.queue.worker-enabled=true",
		"app.execution.queue.max-concurrency=3",
		"app.execution.queue.max-submit-concurrency=2",
		"app.execution.queue.max-run-concurrency=2",
		"app.execution.queue.max-requests-per-minute=5",
		"app.execution.queue.max-attempts=3",
		"app.execution.queue.max-rate-limit-retries=5",
		"app.execution.queue.base-backoff-seconds=2",
		"app.execution.queue.max-backoff-seconds=60",
		"app.execution.queue.max-pending-jobs-per-user=5"
})
class SubmissionQueueIntegrationTest {

	@TestConfiguration
	static class TestConfig {
		@Bean
		Judge0Properties judge0Properties() {
			Judge0Properties props = new Judge0Properties();
			props.setEnabled(true);
			return props;
		}

		@Bean
		SubmissionQueueProperties submissionQueueProperties() {
			SubmissionQueueProperties props = new SubmissionQueueProperties();
			props.setWorkerEnabled(true);
			props.setMaxConcurrency(3);
			props.setMaxSubmitConcurrency(2);
			props.setMaxRunConcurrency(2);
			props.setMaxRequestsPerMinute(5);
			props.setMaxAttempts(3);
			props.setMaxRateLimitRetries(5);
			props.setBaseBackoffSeconds(2L);
			props.setMaxBackoffSeconds(60L);
			props.setMaxPendingJobsPerUser(5);
			return props;
		}

		@Bean
		CodeExecutionService codeExecutionService(Judge0Properties props) {
			return new CodeExecutionService(new MockCodeExecutionEngine(props), props);
		}
	}

	@Autowired
	private SubmissionQueueService queueService;

	@Autowired
	private ProviderExecutionCoordinator providerCoordinator;

	@Autowired
	private SubmissionJobRepository jobRepository;

	@Autowired
	private SubmissionRepository submissionRepository;

	@Autowired
	private UserProblemSolveRepository solveRepository;

	@Autowired
	private ExecutionActiveLeaseRepository leaseRepository;

	@Autowired
	private ExecutionProviderStateRepository stateRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private SubjectRepository subjectRepository;

	@Autowired
	private ProblemRepository problemRepository;

	@Autowired
	private TestCaseRepository testCaseRepository;

	private User alice;
	private User bob;
	private Problem problem;
	private Problem otherProblem;

	@BeforeEach
	void setUp() {
		jobRepository.deleteAll();
		solveRepository.deleteAll();
		submissionRepository.deleteAll();
		leaseRepository.deleteAll();
		stateRepository.findById("onlinecompiler").ifPresent(state -> {
			state.setWindowStartedAt(Instant.now());
			state.setWindowRequestCount(0);
			state.setCooldownUntil(null);
			state.setUpdatedAt(Instant.now());
			stateRepository.saveAndFlush(state);
		});

		alice = userRepository.findByEmailIgnoreCase("alice.queue@test.edu")
				.orElseGet(() -> createUser("Alice Q", "alice_q", "alice.queue@test.edu"));
		alice.setTotalXp(0);
		alice = userRepository.saveAndFlush(alice);

		bob = userRepository.findByEmailIgnoreCase("bob.queue@test.edu")
				.orElseGet(() -> createUser("Bob Q", "bob_q", "bob.queue@test.edu"));
		bob.setTotalXp(0);
		bob = userRepository.saveAndFlush(bob);

		Subject subject = subjectRepository.findBySlugAndActiveTrue("dsa").orElseThrow();
		problem = problemRepository.findBySlugAndPublishedTrue("two-sum")
				.orElseGet(() -> createProblem(subject, "two-sum", "Two Sum"));
		otherProblem = problemRepository.findBySlugAndPublishedTrue("valid-parentheses")
				.orElseGet(() -> createProblem(subject, "valid-parentheses", "Valid Parentheses"));
	}

	@Test
	void duplicateIdempotencyKeyUnderConcurrencyCreatesSingleJobAndRejectsMismatchWith409() throws Exception {
		ExecutorService pool = Executors.newFixedThreadPool(4);
		CountDownLatch ready = new CountDownLatch(4);
		CountDownLatch start = new CountDownLatch(1);
		List<Future<SubmissionJobResponse>> futures = new ArrayList<>();

		for (int i = 0; i < 4; i++) {
			futures.add(pool.submit(() -> {
				ready.countDown();
				start.await();
				return queueService.enqueueSubmission(
						problem.getSlug(),
						new CodeExecutionRequest("java", "class Main {}"),
						alice.getEmail(),
						"same-idem-key-1"
				);
			}));
		}

		ready.await();
		start.countDown();
		List<Long> jobIds = new ArrayList<>();
		for (Future<SubmissionJobResponse> f : futures) {
			jobIds.add(f.get().jobId());
		}
		pool.shutdown();

		assertThat(jobIds).containsOnly(jobIds.get(0));
		assertThat(jobRepository.count()).isEqualTo(1L);

		// Reusing same key with identical payload returns existing job with original slug
		SubmissionJobResponse replay = queueService.enqueueSubmission(
				problem.getSlug(),
				new CodeExecutionRequest("java", "class Main {}"),
				alice.getEmail(),
				"same-idem-key-1"
		);
		assertThat(replay.jobId()).isEqualTo(jobIds.get(0));
		assertThat(replay.problemSlug()).isEqualTo(problem.getSlug());

		// Different problem -> 409 DuplicateResourceException
		assertThatThrownBy(() -> queueService.enqueueSubmission(
				otherProblem.getSlug(),
				new CodeExecutionRequest("java", "class Main {}"),
				alice.getEmail(),
				"same-idem-key-1"
		)).isInstanceOf(DuplicateResourceException.class);

		// Different language -> 409
		assertThatThrownBy(() -> queueService.enqueueSubmission(
				problem.getSlug(),
				new CodeExecutionRequest("python", "class Main {}"),
				alice.getEmail(),
				"same-idem-key-1"
		)).isInstanceOf(DuplicateResourceException.class);

		// Different source code -> 409
		assertThatThrownBy(() -> queueService.enqueueSubmission(
				problem.getSlug(),
				new CodeExecutionRequest("java", "class Main { int x = 1; }"),
				alice.getEmail(),
				"same-idem-key-1"
		)).isInstanceOf(DuplicateResourceException.class);
	}

	@Test
	void fencingTokenBlocksStaleWorkerEvenOnExactSameJvmAfterLeaseExpiry() {
		SubmissionJobResponse enqueued = queueService.enqueueSubmission(
				problem.getSlug(),
				new CodeExecutionRequest("java", "class Main {}"),
				alice.getEmail(),
				"fencing-test-key"
		);

		// 1. Worker A claims job with token A
		ClaimedJobSnapshot claimA = queueService.claimNextJob("same-node-jvm").orElseThrow();
		assertThat(claimA.leaseToken()).isNotBlank();

		// 2. Simulate lease expiration -> recovery puts job back to QUEUED
		SubmissionJob expired = jobRepository.findById(enqueued.jobId()).orElseThrow();
		expired.setLeaseExpiresAt(Instant.now().minusSeconds(10));
		jobRepository.saveAndFlush(expired);
		assertThat(queueService.recoverExpiredLeases()).isEqualTo(1);

		// 3. Same JVM node re-claims job -> receives DISTINCT fencing token B
		ClaimedJobSnapshot claimB = queueService.claimNextJob("same-node-jvm").orElseThrow();
		assertThat(claimB.leaseToken()).isNotEqualTo(claimA.leaseToken());

		ExecutionResult accepted = new ExecutionResult(
				SubmissionVerdict.ACCEPTED, 15, 2048, null, null,
				List.of(new TestCaseExecutionResult(1L, 1, false, SubmissionVerdict.ACCEPTED, "ok", null, 15, 2048))
		);

		// 4. Stale Worker A tries finalize, retry, unavailable, AND lease renewal -> ALL MUST FAIL
		assertThat(queueService.finalizeCompletedJob(
				claimA.jobId(), claimA.leaseToken(), ExecutionLanguage.JAVA, accepted, 1
		)).isFalse();
		assertThat(queueService.handleRetryableFailure(
				claimA.jobId(), claimA.leaseToken(), 1, 3, 0, 5, 0L, false, "stale retry"
		)).isFalse();
		assertThat(queueService.markUnavailable(
				claimA.jobId(), claimA.leaseToken(), "stale unavailable"
		)).isFalse();
		assertThat(queueService.renewJobLease(claimA.jobId(), claimA.leaseToken())).isFalse();

		// 5. Claim B remains intact in RUNNING state and renews/finalizes cleanly
		SubmissionJob stillRunning = jobRepository.findById(enqueued.jobId()).orElseThrow();
		assertThat(stillRunning.getStatus()).isEqualTo(SubmissionJobStatus.RUNNING);
		assertThat(stillRunning.getLeaseToken()).isEqualTo(claimB.leaseToken());
		assertThat(queueService.renewJobLease(claimB.jobId(), claimB.leaseToken())).isTrue();

		assertThat(queueService.finalizeCompletedJob(
				claimB.jobId(), claimB.leaseToken(), ExecutionLanguage.JAVA, accepted, 1
		)).isTrue();
		assertThat(userRepository.findById(alice.getId()).orElseThrow().getTotalXp()).isEqualTo(problem.getXpReward());
		assertThat(solveRepository.countByUserId(alice.getId())).isEqualTo(1L);
		assertThat(submissionRepository.countByUserId(alice.getId())).isEqualTo(1L);
	}

	@Test
	void rateLimitRetryUsesSeparateCounterAndDoesNotConsumeFailureAttempts() {
		SubmissionJobResponse enqueued = queueService.enqueueSubmission(
				problem.getSlug(),
				new CodeExecutionRequest("python", "print(1)"),
				alice.getEmail(),
				"rate-limit-counter-key"
		);

		ClaimedJobSnapshot claim1 = queueService.claimNextJob("worker-1").orElseThrow();
		assertThat(claim1.attemptCount()).isEqualTo(1);
		assertThat(claim1.rateLimitRetries()).isEqualTo(0);

		boolean rescheduled = queueService.handleRetryableFailure(
				claim1.jobId(), claim1.leaseToken(),
				claim1.attemptCount(), claim1.maxAttempts(),
				claim1.rateLimitRetries(), claim1.maxRateLimitRetries(),
				5L, true, "Provider rate-limited."
		);
		assertThat(rescheduled).isTrue();

		SubmissionJob reloaded = jobRepository.findById(enqueued.jobId()).orElseThrow();
		assertThat(reloaded.getStatus()).isEqualTo(SubmissionJobStatus.QUEUED);
		// attempt_count refunded on 429; rate_limit_retries incremented instead
		assertThat(reloaded.getAttemptCount()).isEqualTo(0);
		assertThat(reloaded.getRateLimitRetries()).isEqualTo(1);
		assertThat(providerCoordinator.getRemainingCooldownSeconds()).isGreaterThan(0L);
	}

	@Test
	void concurrentWorkersCannotExceedGlobalRpmBudgetAndWindowRolloverResets() throws Exception {
		// Global RPM cap in this test is 5
		ExecutorService pool = Executors.newFixedThreadPool(8);
		CountDownLatch ready = new CountDownLatch(8);
		CountDownLatch start = new CountDownLatch(1);
		AtomicInteger allowed = new AtomicInteger();
		AtomicInteger denied = new AtomicInteger();
		List<Future<?>> futures = new ArrayList<>();

		for (int i = 0; i < 8; i++) {
			futures.add(pool.submit(() -> {
				ready.countDown();
				try {
					start.await();
				} catch (InterruptedException ex) {
					Thread.currentThread().interrupt();
				}
				if (providerCoordinator.tryConsumeRpmUnits(1) == null) {
					allowed.incrementAndGet();
				} else {
					denied.incrementAndGet();
				}
			}));
		}
		ready.await();
		start.countDown();
		for (Future<?> f : futures) {
			f.get();
		}
		pool.shutdown();

		assertThat(allowed.get()).isEqualTo(5);
		assertThat(denied.get()).isEqualTo(3);

		// Roll window back > 60s -> fresh budget granted
		ExecutionProviderState state = stateRepository.findById("onlinecompiler").orElseThrow();
		state.setWindowStartedAt(Instant.now().minusSeconds(65));
		stateRepository.saveAndFlush(state);
		assertThat(providerCoordinator.tryConsumeRpmUnits(1)).isNull();
	}

	@Test
	void expiredLeaseRecoversOrFailsAndOwnershipEnforced() {
		SubmissionJobResponse r1 = queueService.enqueueSubmission(
				problem.getSlug(), new CodeExecutionRequest("java", "class A {}"), alice.getEmail(), "lease-recover-1"
		);
		SubmissionJobResponse r2 = queueService.enqueueSubmission(
				problem.getSlug(), new CodeExecutionRequest("java", "class B {}"), bob.getEmail(), "lease-exhaust-2"
		);

		assertThatThrownBy(() -> queueService.getOwnedJob(problem.getSlug(), r1.jobId(), bob.getEmail()))
				.isInstanceOf(ResourceNotFoundException.class);

		SubmissionJob j1 = jobRepository.findById(r1.jobId()).orElseThrow();
		j1.setStatus(SubmissionJobStatus.RUNNING);
		j1.setLeaseOwner("dead-node");
		j1.setLeaseToken("tok-1");
		j1.setLeaseExpiresAt(Instant.now().minusSeconds(10));
		j1.setAttemptCount(1);
		j1.setMaxAttempts(3);
		jobRepository.saveAndFlush(j1);

		SubmissionJob j2 = jobRepository.findById(r2.jobId()).orElseThrow();
		j2.setStatus(SubmissionJobStatus.RUNNING);
		j2.setLeaseOwner("dead-node");
		j2.setLeaseToken("tok-2");
		j2.setLeaseExpiresAt(Instant.now().minusSeconds(10));
		j2.setAttemptCount(3);
		j2.setMaxAttempts(3);
		jobRepository.saveAndFlush(j2);

		assertThat(queueService.recoverExpiredLeases()).isEqualTo(2);
		assertThat(jobRepository.findById(r1.jobId()).orElseThrow().getStatus()).isEqualTo(SubmissionJobStatus.QUEUED);
		assertThat(jobRepository.findById(r2.jobId()).orElseThrow().getStatus()).isEqualTo(SubmissionJobStatus.EXECUTION_UNAVAILABLE);
	}

	@Test
	void configValidationAndDbConflictRetryAndRetryAfterParsingWorkStrictly() {
		SubmissionQueueProperties badSubmit = new SubmissionQueueProperties();
		badSubmit.setMaxConcurrency(4);
		badSubmit.setMaxSubmitConcurrency(5);
		assertThatThrownBy(badSubmit::validate).isInstanceOf(IllegalStateException.class);

		SubmissionQueueProperties badRun = new SubmissionQueueProperties();
		badRun.setMaxConcurrency(4);
		badRun.setMaxRunConcurrency(4);
		assertThatThrownBy(badRun::validate).isInstanceOf(IllegalStateException.class);

		HttpHeaders headers = new HttpHeaders();
		headers.add(HttpHeaders.RETRY_AFTER, "7");
		var rateLimitedEx = Judge0StatusMapper.mapHttpFailure(429, headers);
		assertThat(rateLimitedEx).isInstanceOf(ExecutionRateLimitedException.class);
		assertThat(((ExecutionRateLimitedException) rateLimitedEx).getRetryAfterSeconds()).isEqualTo(7L);

		// DbConflictRetry retries transient lock / TiDB 9007 errors, never arbitrary exceptions
		AtomicInteger transientCalls = new AtomicInteger();
		String ok = DbConflictRetry.execute(() -> {
			if (transientCalls.incrementAndGet() < 2) {
				throw new CannotAcquireLockException("TiDB transient lock", new SQLException("Write conflict", "40001", 9007));
			}
			return "recovered";
		});
		assertThat(ok).isEqualTo("recovered");
		assertThat(transientCalls.get()).isEqualTo(2);

		AtomicInteger nonRetryCalls = new AtomicInteger();
		assertThatThrownBy(() -> DbConflictRetry.execute(() -> {
			nonRetryCalls.incrementAndGet();
			throw new IllegalArgumentException("bad input");
		})).isInstanceOf(IllegalArgumentException.class);
		assertThat(nonRetryCalls.get()).isEqualTo(1);
	}

	@Test
	void concurrencyLeasesEnforceTotalCapAndRenewCleanly() {
		AcquiredLease s1 = providerCoordinator.tryAcquireConcurrencyLease(ExecutionActiveLease.SLOT_SUBMIT, "n1").orElseThrow();
		AcquiredLease s2 = providerCoordinator.tryAcquireConcurrencyLease(ExecutionActiveLease.SLOT_SUBMIT, "n2").orElseThrow();
		assertThat(providerCoordinator.tryAcquireConcurrencyLease(ExecutionActiveLease.SLOT_SUBMIT, "n3")).isEmpty();
		AcquiredLease r1 = providerCoordinator.tryAcquireConcurrencyLease(ExecutionActiveLease.SLOT_RUN, "r1").orElseThrow();
		assertThat(providerCoordinator.tryAcquireConcurrencyLease(ExecutionActiveLease.SLOT_RUN, "r2")).isEmpty();

		assertThat(providerCoordinator.renewLease(s1.leaseId(), ExecutionActiveLease.SLOT_SUBMIT)).isTrue();
		assertThat(providerCoordinator.renewLease("non-existent-lease", ExecutionActiveLease.SLOT_SUBMIT)).isFalse();

		providerCoordinator.release(s1.leaseId());
		providerCoordinator.release(s2.leaseId());
		providerCoordinator.release(r1.leaseId());
	}

	private User createUser(String fullName, String username, String email) {
		User u = new User();
		u.setFullName(fullName);
		u.setUsername(username);
		u.setEmail(email);
		u.setPasswordHash("bcrypt-placeholder-not-real-login");
		u.setRole(UserRole.STUDENT);
		u.setTotalXp(0);
		u.setActive(true);
		return userRepository.saveAndFlush(u);
	}

	private Problem createProblem(Subject subject, String slug, String title) {
		Problem p = new Problem();
		p.setSubject(subject);
		p.setSlug(slug);
		p.setTitle(title);
		p.setDifficulty(Difficulty.EASY);
		p.setStatement("Solve " + title);
		p.setXpReward(10);
		p.setPublished(true);
		p = problemRepository.saveAndFlush(p);

		TestCase hidden = new TestCase();
		hidden.setProblem(p);
		hidden.setInputData("HIDDEN_INPUT");
		hidden.setExpectedOutput("HIDDEN_OUTPUT");
		hidden.setSample(false);
		hidden.setOrderIndex(1);
		testCaseRepository.saveAndFlush(hidden);
		return p;
	}
}
