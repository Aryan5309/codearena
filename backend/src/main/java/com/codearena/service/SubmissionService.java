package com.codearena.service;

import com.codearena.dto.CodeExecutionRequest;
import com.codearena.dto.RunCodeResponse;
import com.codearena.dto.RunTestCaseResultResponse;
import com.codearena.dto.SubmissionHistoryResponse;
import com.codearena.dto.SubmissionResultResponse;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.TestCase;
import com.codearena.entity.User;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.SubmissionPersistenceService.PersistedSubmissionOutcome;
import com.codearena.service.execution.CodeExecutionService;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import com.codearena.service.execution.TestCaseExecutionResult;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

	public SubmissionService(
			UserRepository userRepository,
			ProblemRepository problemRepository,
			TestCaseRepository testCaseRepository,
			SubmissionRepository submissionRepository,
			CodeExecutionService codeExecutionService,
			SubmissionPersistenceService submissionPersistenceService
	) {
		this.userRepository = userRepository;
		this.problemRepository = problemRepository;
		this.testCaseRepository = testCaseRepository;
		this.submissionRepository = submissionRepository;
		this.codeExecutionService = codeExecutionService;
		this.submissionPersistenceService = submissionPersistenceService;
	}

	@Transactional(readOnly = true)
	public RunCodeResponse runCode(
			String problemSlug,
			CodeExecutionRequest request,
			String authenticatedEmail
	) {
		requireActiveUser(authenticatedEmail);
		Problem problem = requirePublishedProblem(problemSlug);
		ExecutionLanguage language = codeExecutionService.validateAndParseLanguage(request.language());
		codeExecutionService.validateSourceCode(request.sourceCode());

		// Run Code strictly fetches visible sample test cases only.
		List<TestCase> sampleCases = testCaseRepository
				.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(problem.getId());

		ExecutionResult result = codeExecutionService.execute(
				problem.getSlug(),
				language,
				request.sourceCode(),
				sampleCases
		);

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
				problem.getSlug(),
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
				submittedAt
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
		if (subject == null || !Boolean.TRUE.equals(subject.getActive())) {
			throw new ResourceNotFoundException("Problem not found: " + slug);
		}
		return problem;
	}
}
