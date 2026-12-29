package com.codearena.service;

import com.codearena.dto.CodeExecutionRequest;
import com.codearena.dto.RunCodeResponse;
import com.codearena.dto.RunTestCaseResultResponse;
import com.codearena.dto.SubmissionHistoryResponse;
import com.codearena.dto.SubmissionJobResponse;
import com.codearena.dto.SubmissionResultResponse;
import com.codearena.entity.ExecutionActiveLease;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.TestCase;
import com.codearena.entity.User;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.ProviderExecutionCoordinator.AcquiredLease;
import com.codearena.service.SubmissionPersistenceService.PersistedSubmissionOutcome;
import com.codearena.service.execution.CodeExecutionService;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import com.codearena.service.execution.TestCaseExecutionResult;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Coordinates Run Code (sample cases only, non-persistent), Submit Solution (all test cases evaluated
 * server-side without exposing hidden test data), and per-user problem submission history.
 */
@Service
public class SubmissionService {

	private final UserRepository userRepository;
	private final ProblemRepository problemRepository;
	private final TestCaseRepository testCaseRepository;
	private final SubmissionRepository submissionRepository;
	private final CodeExecutionService codeExecutionService;
	private final SubmissionPersistenceService submissionPersistenceService;
	private final ProviderExecutionCoordinator providerCoordinator;
	private final SubmissionQueueService submissionQueueService;
	private final TransactionTemplate readOnlyTx;

	public SubmissionService(
			UserRepository userRepository,
			ProblemRepository problemRepository,
			TestCaseRepository testCaseRepository,
			SubmissionRepository submissionRepository,
			CodeExecutionService codeExecutionService,
			SubmissionPersistenceService submissionPersistenceService
	) {
		this(
				userRepository,
				problemRepository,
				testCaseRepository,
				submissionRepository,
				codeExecutionService,
				submissionPersistenceService,
				null,
				null,
				null
		);
	}

	@Autowired
	public SubmissionService(
			UserRepository userRepository,
			ProblemRepository problemRepository,
			TestCaseRepository testCaseRepository,
			SubmissionRepository submissionRepository,
			CodeExecutionService codeExecutionService,
			SubmissionPersistenceService submissionPersistenceService,
			ProviderExecutionCoordinator providerCoordinator,
			SubmissionQueueService submissionQueueService,
			PlatformTransactionManager transactionManager
	) {
		this.userRepository = userRepository;
		this.problemRepository = problemRepository;
		this.testCaseRepository = testCaseRepository;
		this.submissionRepository = submissionRepository;
		this.codeExecutionService = codeExecutionService;
		this.submissionPersistenceService = submissionPersistenceService;
		this.providerCoordinator = providerCoordinator;
		this.submissionQueueService = submissionQueueService;
		if (transactionManager != null) {
			TransactionTemplate template = new TransactionTemplate(transactionManager);
			template.setReadOnly(true);
			this.readOnlyTx = template;
		} else {
			this.readOnlyTx = null;
		}
	}

	/**
	 * Executes student code against visible sample test cases ONLY (non-persistent).
	 * Deliberately NOT annotated {@code @Transactional} so HikariCP connections are released
	 * BEFORE calling the external execution provider.
	 */
	public RunCodeResponse runCode(
			String problemSlug,
			CodeExecutionRequest request,
			String authenticatedEmail
	) {
		ExecutionLanguage language = codeExecutionService.validateAndParseLanguage(request.language());
		codeExecutionService.validateSourceCode(request.sourceCode());

		PreparedRunContext context = loadRunContextInShortTransaction(problemSlug, authenticatedEmail);
		List<TestCase> sampleCases = context.sampleCases();

		AcquiredLease lease = null;
		if (providerCoordinator != null) {
			String runOwner = "run-" + context.userId() + "-" + UUID.randomUUID().toString().substring(0, 8);
			Optional<AcquiredLease> leaseOpt = providerCoordinator.tryAcquireConcurrencyLease(
					ExecutionActiveLease.SLOT_RUN,
					runOwner
			);
			if (leaseOpt.isEmpty()) {
				long retryAfter = Math.max(2L, providerCoordinator.getRemainingCooldownSeconds());
				throw new ExecutionRateLimitedException(
						"Code runner is temporarily at capacity. Please wait a few seconds and try again.",
						retryAfter
				);
			}
			lease = leaseOpt.get();
		}

		ExecutionResult result;
		try {
			Runnable rpmHook = providerCoordinator != null ? providerCoordinator::consumeRpmUnitOrThrow : null;
			result = codeExecutionService.execute(
					context.problemSlug(),
					language,
					request.sourceCode(),
					sampleCases,
					rpmHook
			);
		} catch (ExecutionRateLimitedException ex) {
			if (providerCoordinator != null) {
				providerCoordinator.recordProviderCooldown(Math.max(3L, ex.getRetryAfterSeconds()));
			}
			throw ex;
		} finally {
			if (lease != null && providerCoordinator != null) {
				providerCoordinator.release(lease.leaseId());
			}
		}

		Map<Long, TestCase> sampleById = sampleCases.stream()
				.filter(tc -> tc.getId() != null)
				.collect(Collectors.toMap(TestCase::getId, Function.identity()));

		List<TestCaseExecutionResult> caseResults = result.testCaseResults() != null
				? result.testCaseResults()
				: List.of();

		List<RunTestCaseResultResponse> sampleResponses = caseResults.stream()
				.filter(TestCaseExecutionResult::sample)
				.filter(r -> r.testCaseId() == null || sampleById.containsKey(r.testCaseId()))
				.map(r -> {
					TestCase matched = r.testCaseId() != null ? sampleById.get(r.testCaseId()) : null;
					return new RunTestCaseResultResponse(
							r.testCaseId(),
							r.orderIndex(),
							matched != null ? matched.getInputData() : null,
							matched != null ? matched.getExpectedOutput() : null,
							r.actualOutput(),
							r.verdict(),
							codeExecutionService.sanitizeDiagnostic(r.stderr()),
							r.executionTimeMs(),
							r.memoryUsedKb()
					);
				})
				.toList();

		int passedCount = (int) sampleResponses.stream()
				.filter(r -> r.verdict() == SubmissionVerdict.ACCEPTED)
				.count();
		int totalCount = sampleCases.size();

		return new RunCodeResponse(
				context.problemSlug(),
				language.getKey(),
				result.overallVerdict(),
				passedCount,
				totalCount,
				result.executionTimeMs(),
				result.memoryUsedKb(),
				codeExecutionService.sanitizeDiagnostic(result.compileOutput()),
				sampleResponses
		);
	}

	public SubmissionJobResponse enqueueSubmission(
			String problemSlug,
			CodeExecutionRequest request,
			String authenticatedEmail,
			String idempotencyKey
	) {
		if (submissionQueueService == null) {
			throw new IllegalStateException("Submission queue service is not configured.");
		}
		return submissionQueueService.enqueueSubmission(problemSlug, request, authenticatedEmail, idempotencyKey);
	}

	public SubmissionJobResponse getSubmissionJob(
			String problemSlug,
			Long jobId,
			String authenticatedEmail
	) {
		if (submissionQueueService == null) {
			throw new IllegalStateException("Submission queue service is not configured.");
		}
		return submissionQueueService.getOwnedJob(problemSlug, jobId, authenticatedEmail);
	}

	public List<SubmissionJobResponse> getActiveSubmissionJobs(
			String problemSlug,
			String authenticatedEmail
	) {
		if (submissionQueueService == null) {
			throw new IllegalStateException("Submission queue service is not configured.");
		}
		return submissionQueueService.getActiveJobsForProblem(problemSlug, authenticatedEmail);
	}

	private PreparedRunContext loadRunContextInShortTransaction(String problemSlug, String authenticatedEmail) {
		if (readOnlyTx != null) {
			return readOnlyTx.execute(status -> loadRunContext(problemSlug, authenticatedEmail));
		}
		return loadRunContext(problemSlug, authenticatedEmail);
	}

	private PreparedRunContext loadRunContext(String problemSlug, String authenticatedEmail) {
		User user = requireActiveUser(authenticatedEmail);
		Problem problem = requirePublishedProblem(problemSlug);
		// Run Code strictly fetches visible sample test cases only.
		List<TestCase> sampleCases = testCaseRepository
				.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(problem.getId());
		return new PreparedRunContext(user.getId(), problem.getSlug(), sampleCases);
	}

	private record PreparedRunContext(Long userId, String problemSlug, List<TestCase> sampleCases) {
	}

	public SubmissionResultResponse submitSolution(
			String problemSlug,
			CodeExecutionRequest request,
			String authenticatedEmail
	) {
		User user = requireActiveUser(authenticatedEmail);
		Problem problem = requirePublishedProblem(problemSlug);
		ExecutionLanguage language = codeExecutionService.validateAndParseLanguage(request.language());
		codeExecutionService.validateSourceCode(request.sourceCode());

		// All ordered test cases are evaluated strictly server-side without holding a DB write lock during execution.
		List<TestCase> allCases = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(problem.getId());

		ExecutionResult result = codeExecutionService.execute(
				problem.getSlug(),
				language,
				request.sourceCode(),
				allCases
		);

		PersistedSubmissionOutcome outcome = submissionPersistenceService.recordEvaluatedSubmission(
				user,
				problem,
				language,
				request.sourceCode(),
				result
		);

		List<TestCaseExecutionResult> caseResults = result.testCaseResults() != null
				? result.testCaseResults()
				: List.of();

		int passedCount = (int) caseResults.stream()
				.filter(r -> r.verdict() == SubmissionVerdict.ACCEPTED)
				.count();
		int totalCount = allCases.size();

		Integer failedOrder = (result.overallVerdict() == SubmissionVerdict.ACCEPTED
				|| result.overallVerdict() == SubmissionVerdict.COMPILATION_ERROR)
				? null
				: caseResults.stream()
						.filter(r -> r.verdict() != SubmissionVerdict.ACCEPTED)
						.map(TestCaseExecutionResult::orderIndex)
						.findFirst()
						.orElse(null);

		Submission saved = outcome.submission();
		Instant submittedAt = saved.getCreatedAt() != null ? saved.getCreatedAt() : Instant.now();

		return new SubmissionResultResponse(
				saved.getId(),
				problem.getSlug(),
				saved.getLanguage(),
				saved.getVerdict(),
				passedCount,
				totalCount,
				failedOrder,
				saved.getExecutionTimeMs(),
				saved.getMemoryUsedKb(),
				outcome.xpAwarded(),
				outcome.newlySolved(),
				codeExecutionService.sanitizeDiagnostic(result.compileOutput()),
				codeExecutionService.sanitizeDiagnostic(result.runtimeError()),
				submittedAt,
				outcome.originalXp(),
				outcome.hintsUsed(),
				outcome.xpMultiplier(),
				outcome.rewardPolicyVersion()
		);
	}

	@Transactional(readOnly = true)
	public List<SubmissionHistoryResponse> getProblemSubmissions(
			String problemSlug,
			String authenticatedEmail
	) {
		User user = requireActiveUser(authenticatedEmail);
		Problem problem = requirePublishedProblem(problemSlug);

		return submissionRepository
				.findByUserIdAndProblemIdOrderByCreatedAtDesc(user.getId(), problem.getId())
				.stream()
				.map(submission -> new SubmissionHistoryResponse(
						submission.getId(),
						problem.getSlug(),
						submission.getLanguage(),
						submission.getVerdict(),
						submission.getExecutionTimeMs(),
						submission.getMemoryUsedKb(),
						submission.getXpAwarded(),
						submission.getCreatedAt()
				))
				.toList();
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
}
