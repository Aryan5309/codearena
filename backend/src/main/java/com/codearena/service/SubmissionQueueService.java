package com.codearena.service;

import com.codearena.config.Judge0Properties;
import com.codearena.config.SubmissionQueueProperties;
import com.codearena.dto.CodeExecutionRequest;
import com.codearena.dto.SubmissionJobResponse;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionJob;
import com.codearena.entity.SubmissionJobStatus;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.TestCase;
import com.codearena.entity.User;
import com.codearena.entity.UserProblemSolve;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubmissionJobRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.SubmissionPersistenceService.PersistedSubmissionOutcome;
import com.codearena.service.execution.CodeExecutionService;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import com.codearena.service.execution.TestCaseExecutionResult;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Pattern;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Manages the durable TiDB-backed submission job lifecycle: idempotent enqueueing with SHA-256
 * payload verification, atomic per-claim UUID fencing tokens, lease renewal, crash recovery,
 * separate HTTP 429 retry accounting, ownership-scoped status retrieval, and exactly-once XP.
 */
@Service
public class SubmissionQueueService {

	private static final Pattern SAFE_IDEMPOTENCY_KEY = Pattern.compile("^[\\x21-\\x7E]{1,100}$");
	private static final List<SubmissionJobStatus> ACTIVE_STATUSES = List.of(
			SubmissionJobStatus.QUEUED,
			SubmissionJobStatus.RUNNING
	);

	private final SubmissionJobRepository jobRepository;
	private final UserRepository userRepository;
	private final ProblemRepository problemRepository;
	private final TestCaseRepository testCaseRepository;
	private final CodeExecutionService codeExecutionService;
	private final SubmissionPersistenceService submissionPersistenceService;
	private final ProviderExecutionCoordinator providerCoordinator;
	private final Judge0Properties judge0Properties;
	private final SubmissionQueueProperties properties;
	private final TransactionTemplate writeTx;
	private final TransactionTemplate readTx;
	private UserProblemSolveRepository solveRepository;

	@org.springframework.beans.factory.annotation.Autowired(required = false)
	public void setSolveRepository(UserProblemSolveRepository solveRepository) {
		this.solveRepository = solveRepository;
	}

	public SubmissionQueueService(
			SubmissionJobRepository jobRepository,
			UserRepository userRepository,
			ProblemRepository problemRepository,
			TestCaseRepository testCaseRepository,
			CodeExecutionService codeExecutionService,
			SubmissionPersistenceService submissionPersistenceService,
			ProviderExecutionCoordinator providerCoordinator,
			Judge0Properties judge0Properties,
			SubmissionQueueProperties properties,
			PlatformTransactionManager transactionManager
	) {
		this.jobRepository = jobRepository;
		this.userRepository = userRepository;
		this.problemRepository = problemRepository;
		this.testCaseRepository = testCaseRepository;
		this.codeExecutionService = codeExecutionService;
		this.submissionPersistenceService = submissionPersistenceService;
		this.providerCoordinator = providerCoordinator;
		this.judge0Properties = judge0Properties;
		this.properties = properties;
		this.writeTx = new TransactionTemplate(transactionManager);
		this.writeTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
		this.readTx = new TransactionTemplate(transactionManager);
		this.readTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
		this.readTx.setReadOnly(true);
	}

	public SubmissionJobResponse enqueueSubmission(
			String problemSlug,
			CodeExecutionRequest request,
			String authenticatedEmail,
			String rawIdempotencyKey
	) {
		if (!judge0Properties.isEnabled() || !properties.isWorkerEnabled()) {
			throw new ExecutionUnavailableException(
					"Code execution sandbox is currently disabled on this server."
			);
		}
		ExecutionLanguage language = codeExecutionService.validateAndParseLanguage(request.language());
		codeExecutionService.validateSourceCode(request.sourceCode());
		String idempotencyKey = normalizeOrGenerateIdempotencyKey(rawIdempotencyKey);

		try {
			return writeTx.execute(status -> {
				User foundUser = requireActiveUser(authenticatedEmail);
				// Lock user row so concurrent distinct idempotency keys cannot bypass maxPendingJobsPerUser.
				User user = userRepository.findActiveByIdForUpdate(foundUser.getId())
						.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));
				Problem problem = requirePublishedProblem(problemSlug);
				String requestHash = computeRequestHash(user.getId(), problem.getId(), language.getKey(), request.sourceCode());

				Optional<SubmissionJob> existing = jobRepository.findByUserIdAndIdempotencyKey(
						user.getId(), idempotencyKey
				);
				if (existing.isPresent()) {
					return verifyAndMapExistingJob(existing.get(), requestHash);
				}

				long activeCount = jobRepository.countByUserIdAndStatusIn(user.getId(), ACTIVE_STATUSES);
				if (activeCount >= properties.getMaxPendingJobsPerUser()) {
					throw new ExecutionRateLimitedException(
							"You already have several submissions queued. Please wait for them to finish before submitting again.",
							5L
					);
				}

				SubmissionJob job = new SubmissionJob();
				job.setUser(user);
				job.setProblem(problem);
				job.setIdempotencyKey(idempotencyKey);
				job.setRequestHash(requestHash);
				job.setLanguage(language.getKey());
				job.setSourceCode(request.sourceCode());
				job.setStatus(SubmissionJobStatus.QUEUED);
				job.setAttemptCount(0);
				job.setMaxAttempts(properties.getMaxAttempts());
				job.setRateLimitRetries(0);
				job.setMaxRateLimitRetries(properties.getMaxRateLimitRetries());
				job.setXpAwarded(0);
				job.setNewlySolved(false);

				SubmissionJob saved = jobRepository.saveAndFlush(job);
				return toResponse(saved, problem.getSlug());
			});
		} catch (DataIntegrityViolationException ex) {
			// Concurrent duplicate insert with identical (user_id, idempotency_key): verify hash
			// inside a fresh clean read-only transaction so Hibernate never touches the failed session.
			SubmissionJobResponse winner = readTx.execute(status -> {
				User user = requireActiveUser(authenticatedEmail);
				Problem problem = requirePublishedProblem(problemSlug);
				String requestHash = computeRequestHash(user.getId(), problem.getId(), language.getKey(), request.sourceCode());
				return jobRepository.findByUserIdAndIdempotencyKey(user.getId(), idempotencyKey)
						.map(job -> verifyAndMapExistingJob(job, requestHash))
						.orElse(null);
			});
			if (winner != null) {
				return winner;
			}
			throw ex;
		}
	}

	private SubmissionJobResponse verifyAndMapExistingJob(SubmissionJob existing, String expectedHash) {
		String storedHash = existing.getRequestHash();
		if (storedHash == null) {
			// Legacy row fallback: compute hash from persisted values.
			storedHash = computeRequestHash(
					existing.getUser().getId(),
					existing.getProblem().getId(),
					existing.getLanguage(),
					existing.getSourceCode()
			);
		}
		if (!storedHash.equals(expectedHash)) {
			throw new DuplicateResourceException(
					"Idempotency-Key was already used with a different problem, language, or source code."
			);
		}
		// Always return the existing job's own problem slug — never relabel with incoming slug.
		return toResponse(existing, existing.getProblem().getSlug());
	}

	@Transactional(readOnly = true)
	public SubmissionJobResponse getOwnedJob(
			String problemSlug,
			Long jobId,
			String authenticatedEmail
	) {
		User user = requireActiveUser(authenticatedEmail);
		SubmissionJob job = jobRepository.findOwnedById(jobId, user.getId())
				.orElseThrow(() -> new ResourceNotFoundException("Submission job not found."));
		if (!job.getProblem().getSlug().equals(problemSlug)) {
			throw new ResourceNotFoundException("Submission job not found.");
		}
		return toResponse(job, job.getProblem().getSlug());
	}

	@Transactional(readOnly = true)
	public List<SubmissionJobResponse> getActiveJobsForProblem(
			String problemSlug,
			String authenticatedEmail
	) {
		User user = requireActiveUser(authenticatedEmail);
		Problem problem = requirePublishedProblem(problemSlug);
		return jobRepository.findByUserIdAndProblemIdAndStatusIn(user.getId(), problem.getId(), ACTIVE_STATUSES)
				.stream()
				.map(job -> toResponse(job, problem.getSlug()))
				.toList();
	}

	public Optional<ClaimedJobSnapshot> claimNextJob(String ownerId) {
		return DbConflictRetry.execute(() -> writeTx.execute(status -> {
			Instant now = Instant.now();
			List<Long> candidates = jobRepository.findClaimableJobIds(now, PageRequest.of(0, 5));
			for (Long candidateId : candidates) {
				String leaseToken = UUID.randomUUID().toString();
				Instant leaseExpiresAt = now.plusSeconds(properties.getLeaseDurationSeconds());
				int updated = jobRepository.claimQueuedJob(candidateId, ownerId, leaseToken, now, leaseExpiresAt);
				if (updated == 1) {
					Optional<SubmissionJob> loadedOpt = jobRepository.findByIdWithUserAndProblem(candidateId);
					if (loadedOpt.isEmpty()) {
						continue;
					}
					SubmissionJob job = loadedOpt.get();
					List<TestCase> allCases = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(
							job.getProblem().getId()
					);
					return Optional.of(new ClaimedJobSnapshot(
							job.getId(),
							ownerId,
							leaseToken,
							job.getUser().getId(),
							job.getProblem().getId(),
							job.getProblem().getSlug(),
							job.getLanguage(),
							job.getSourceCode(),
							job.getAttemptCount() != null ? job.getAttemptCount() : 1,
							job.getMaxAttempts() != null ? job.getMaxAttempts() : properties.getMaxAttempts(),
							job.getRateLimitRetries() != null ? job.getRateLimitRetries() : 0,
							job.getMaxRateLimitRetries() != null ? job.getMaxRateLimitRetries() : properties.getMaxRateLimitRetries(),
							allCases
					));
				}
			}
			return Optional.empty();
		}));
	}

	public boolean renewJobLease(Long jobId, String leaseToken) {
		if (jobId == null || leaseToken == null || leaseToken.isBlank()) {
			return false;
		}
		Integer updated = DbConflictRetry.execute(() -> writeTx.execute(status -> {
			Instant now = Instant.now();
			return jobRepository.renewRunningJobLease(
					jobId,
					leaseToken,
					now,
					now.plusSeconds(properties.getLeaseDurationSeconds())
			);
		}));
		return updated != null && updated == 1;
	}

	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public boolean finalizeCompletedJob(
			Long jobId,
			String leaseToken,
			ExecutionLanguage language,
			ExecutionResult result,
			int totalTestCases
	) {
		if (leaseToken == null || leaseToken.isBlank()) {
			return false;
		}
		SubmissionJob job = jobRepository.findByIdForUpdate(jobId).orElse(null);
		if (job == null) {
			return false;
		}
		// Fencing token check: reject stale attempts even if they came from the exact same JVM node.
		if (job.getStatus() != SubmissionJobStatus.RUNNING
				|| !leaseToken.equals(job.getLeaseToken())
				|| job.getSubmission() != null) {
			return false;
		}

		User user = job.getUser();
		Problem problem = job.getProblem();
		PersistedSubmissionOutcome outcome = submissionPersistenceService.recordEvaluatedSubmission(
				user,
				problem,
				language,
				job.getSourceCode(),
				result
		);

		List<TestCaseExecutionResult> caseResults = result.testCaseResults() != null
				? result.testCaseResults()
				: List.of();
		int passedCount = (int) caseResults.stream()
				.filter(r -> r.verdict() == SubmissionVerdict.ACCEPTED)
				.count();
		Integer failedOrder = (result.overallVerdict() == SubmissionVerdict.ACCEPTED
				|| result.overallVerdict() == SubmissionVerdict.COMPILATION_ERROR)
				? null
				: caseResults.stream()
						.filter(r -> r.verdict() != SubmissionVerdict.ACCEPTED)
						.map(TestCaseExecutionResult::orderIndex)
						.findFirst()
						.orElse(null);

		Submission saved = outcome.submission();
		job.setSubmission(saved);
		job.setStatus(SubmissionJobStatus.COMPLETED);
		job.setVerdict(saved.getVerdict());
		job.setPassedCount(passedCount);
		job.setTotalCount(totalTestCases);
		job.setFailedCaseOrder(failedOrder);
		job.setExecutionTimeMs(saved.getExecutionTimeMs());
		job.setMemoryUsedKb(saved.getMemoryUsedKb());
		job.setXpAwarded(outcome.xpAwarded());
		job.setNewlySolved(outcome.newlySolved());
		job.setCompileOutput(codeExecutionService.sanitizeDiagnostic(result.compileOutput()));
		job.setRuntimeError(codeExecutionService.sanitizeDiagnostic(result.runtimeError()));
		job.setErrorMessage(null);
		job.setLeaseOwner(null);
		job.setLeaseToken(null);
		job.setLeaseExpiresAt(null);
		job.setCompletedAt(Instant.now());
		jobRepository.save(job);
		return true;
	}

	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public boolean handleRetryableFailure(
			Long jobId,
			String leaseToken,
			int attemptCount,
			int maxAttempts,
			int rateLimitRetries,
			int maxRateLimitRetries,
			long retryAfterSeconds,
			boolean rateLimited,
			String safeMessage
	) {
		if (leaseToken == null || leaseToken.isBlank()) {
			return false;
		}
		Instant now = Instant.now();
		if (rateLimited) {
			long delaySeconds = computeBackoffSeconds(rateLimitRetries + 1, retryAfterSeconds);
			providerCoordinator.recordProviderCooldown(delaySeconds);
			if (rateLimitRetries < maxRateLimitRetries) {
				int updated = jobRepository.rescheduleRateLimitedJob(
						jobId,
						leaseToken,
						now.plusSeconds(delaySeconds),
						truncateError(safeMessage != null ? safeMessage : "Code runner is busy; waiting to retry.")
				);
				return updated == 1;
			}
		} else if (attemptCount < maxAttempts) {
			long delaySeconds = computeBackoffSeconds(attemptCount, retryAfterSeconds);
			int updated = jobRepository.rescheduleRunningJob(
					jobId,
					leaseToken,
					now.plusSeconds(delaySeconds),
					truncateError(safeMessage != null ? safeMessage : "Temporary runner failure; retrying shortly.")
			);
			return updated == 1;
		}

		int updated = jobRepository.markRunningJobUnavailable(
				jobId,
				leaseToken,
				now,
				truncateError(safeMessage != null ? safeMessage : "Code execution is temporarily unavailable.")
		);
		return updated == 1;
	}

	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public boolean markUnavailable(Long jobId, String leaseToken, String safeMessage) {
		if (leaseToken == null || leaseToken.isBlank()) {
			return false;
		}
		return jobRepository.markRunningJobUnavailable(
				jobId,
				leaseToken,
				Instant.now(),
				truncateError(safeMessage != null ? safeMessage : "Code execution is temporarily unavailable.")
		) == 1;
	}

	public int recoverExpiredLeases() {
		return DbConflictRetry.execute(() -> writeTx.execute(status -> {
			Instant now = Instant.now();
			int requeued = jobRepository.recoverExpiredLeasesToQueue(now);
			int failed = jobRepository.failExpiredLeasesBeyondMaxAttempts(now);
			return requeued + failed;
		}));
	}

	long computeBackoffSeconds(int attemptCount, long retryAfterSeconds) {
		long base = properties.getBaseBackoffSeconds();
		long max = properties.getMaxBackoffSeconds();
		if (retryAfterSeconds > 0L) {
			return Math.max(1L, Math.min(max, retryAfterSeconds));
		}
		int shift = Math.max(0, Math.min(6, attemptCount - 1));
		long expDelay = Math.min(max, base * (1L << shift));
		long jitter = ThreadLocalRandom.current().nextLong(0L, Math.max(1L, expDelay / 3L + 1L));
		return Math.min(max, expDelay + jitter);
	}

	public static String computeRequestHash(Long userId, Long problemId, String language, String sourceCode) {
		String canonical = userId + "\n" + problemId + "\n" + (language != null ? language : "") + "\n" + (sourceCode != null ? sourceCode : "");
		try {
			MessageDigest digest = MessageDigest.getInstance("SHA-256");
			return HexFormat.of().formatHex(digest.digest(canonical.getBytes(StandardCharsets.UTF_8)));
		} catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException("SHA-256 algorithm unavailable.", ex);
		}
	}

	private String normalizeOrGenerateIdempotencyKey(String rawKey) {
		if (rawKey == null || rawKey.isBlank()) {
			return UUID.randomUUID().toString();
		}
		String trimmed = rawKey.trim();
		if (!SAFE_IDEMPOTENCY_KEY.matcher(trimmed).matches()) {
			throw new IllegalArgumentException(
					"Idempotency-Key must be 1 to 100 printable ASCII characters without spaces."
			);
		}
		return trimmed;
	}

	private String truncateError(String message) {
		if (message == null) {
			return null;
		}
		String trimmed = message.trim();
		return trimmed.length() <= 500 ? trimmed : trimmed.substring(0, 500);
	}

	private SubmissionJobResponse toResponse(SubmissionJob job, String problemSlug) {
		Long queuePosition = job.getStatus() == SubmissionJobStatus.QUEUED && job.getId() != null
				? jobRepository.countQueuePosition(job.getId())
				: null;
		Integer originalXp = null;
		Integer hintsUsed = null;
		java.math.BigDecimal xpMultiplier = null;
		String rewardPolicyVersion = null;
		if (job.getStatus() == SubmissionJobStatus.COMPLETED
				&& Boolean.TRUE.equals(job.getNewlySolved())
				&& solveRepository != null
				&& job.getUser() != null
				&& job.getProblem() != null) {
			UserProblemSolve solve = solveRepository
					.findByUserIdAndProblemId(job.getUser().getId(), job.getProblem().getId())
					.orElse(null);
			if (solve != null) {
				originalXp = solve.getOriginalXp();
				hintsUsed = solve.getHintsUsed();
				xpMultiplier = solve.getXpMultiplier();
				rewardPolicyVersion = solve.getRewardPolicyVersion();
			}
		}
		return new SubmissionJobResponse(
				job.getId(),
				job.getSubmission() != null ? job.getSubmission().getId() : null,
				problemSlug,
				job.getLanguage(),
				job.getStatus(),
				job.getVerdict(),
				job.getPassedCount(),
				job.getTotalCount(),
				job.getFailedCaseOrder(),
				job.getExecutionTimeMs(),
				job.getMemoryUsedKb(),
				job.getXpAwarded() != null ? job.getXpAwarded() : 0,
				Boolean.TRUE.equals(job.getNewlySolved()),
				job.getCompileOutput(),
				job.getRuntimeError(),
				job.getErrorMessage(),
				queuePosition,
				job.getAttemptCount() != null ? job.getAttemptCount() : 0,
				job.getMaxAttempts() != null ? job.getMaxAttempts() : properties.getMaxAttempts(),
				job.getNextAttemptAt(),
				job.getCreatedAt(),
				job.getStartedAt(),
				job.getCompletedAt(),
				originalXp,
				hintsUsed,
				xpMultiplier,
				rewardPolicyVersion
		);
	}

	private User requireActiveUser(String authenticatedEmail) {
		if (authenticatedEmail == null || authenticatedEmail.isBlank()) {
			throw new ResourceNotFoundException("Authenticated student profile not found.");
		}
		return userRepository.findByEmailIgnoreCase(authenticatedEmail)
				.filter(u -> Boolean.TRUE.equals(u.getActive()))
				.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));
	}

	private Problem requirePublishedProblem(String slug) {
		Problem problem = problemRepository.findBySlugAndPublishedTrue(slug)
				.orElseThrow(() -> new ResourceNotFoundException("Problem not found: " + slug));

		Subject subject = problem.getSubject();
		if (subject == null || !subject.isAvailableToStudents()) {
			throw new ResourceNotFoundException("Problem not found: " + slug);
		}
		return problem;
	}

	public record ClaimedJobSnapshot(
			Long jobId,
			String leaseOwner,
			String leaseToken,
			Long userId,
			Long problemId,
			String problemSlug,
			String language,
			String sourceCode,
			int attemptCount,
			int maxAttempts,
			int rateLimitRetries,
			int maxRateLimitRetries,
			List<TestCase> testCases
	) {
	}
}
