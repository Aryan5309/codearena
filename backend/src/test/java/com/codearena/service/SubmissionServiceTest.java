package com.codearena.service;

import com.codearena.config.Judge0Properties;
import com.codearena.dto.CodeExecutionRequest;
import com.codearena.dto.RunCodeResponse;
import com.codearena.dto.SubmissionHistoryResponse;
import com.codearena.dto.SubmissionResultResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.TestCase;
import com.codearena.entity.User;
import com.codearena.entity.UserProblemSolve;
import com.codearena.entity.UserRole;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.execution.CodeExecutionEngine;
import com.codearena.service.execution.CodeExecutionService;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import com.codearena.service.execution.MockCodeExecutionEngine;
import com.codearena.service.execution.TestCaseExecutionResult;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SubmissionServiceTest {

	@Mock
	private UserRepository userRepository;

	@Mock
	private ProblemRepository problemRepository;

	@Mock
	private TestCaseRepository testCaseRepository;

	@Mock
	private SubmissionRepository submissionRepository;

	@Mock
	private UserProblemSolveRepository userProblemSolveRepository;

	private Judge0Properties judge0Properties;
	private SubmissionPersistenceService persistenceService;
	private ObjectMapper objectMapper;

	@BeforeEach
	void setUp() {
		judge0Properties = new Judge0Properties();
		persistenceService = new SubmissionPersistenceService(
				submissionRepository,
				userProblemSolveRepository,
				userRepository
		);
		objectMapper = new ObjectMapper().registerModule(new JavaTimeModule());
	}

	@Test
	void runCodeInMockModeUsesSampleCasesOnlyAndReturnsUnavailableWithoutPersistence() {
		SubmissionService service = createSubmissionService(new MockCodeExecutionEngine(judge0Properties));
		User user = buildUser(10L, "student@college.edu");
		Problem problem = buildProblem(100L, "two-sum", 20);
		TestCase sample = buildTestCase(1L, 1, true, "SAMPLE_IN", "SAMPLE_OUT");

		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(user));
		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(testCaseRepository.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(100L))
				.thenReturn(List.of(sample));

		assertThatThrownBy(() -> service.runCode(
				"two-sum",
				new CodeExecutionRequest("java", "class Main {}"),
				"student@college.edu"
		)).isInstanceOf(ExecutionUnavailableException.class);

		verify(testCaseRepository).findByProblemIdAndSampleTrueOrderByOrderIndexAsc(100L);
		verify(testCaseRepository, never()).findByProblemIdOrderByOrderIndexAsc(anyLong());
		verifyNoInteractions(submissionRepository, userProblemSolveRepository);
		verify(userRepository, never()).incrementTotalXp(anyLong(), anyInt());
	}

	@Test
	void runCodeWithConfiguredTestEngineEvaluatesSamplesOnlyAndNeverSavesSubmissionOrXp() {
		CodeExecutionEngine stubEngine = MockCodeExecutionEngine.withHandler(judge0Properties, req -> {
			assertThat(req.testCases()).hasSize(1);
			assertThat(req.testCases().get(0).sample()).isTrue();
			return new ExecutionResult(
					SubmissionVerdict.ACCEPTED,
					12,
					512,
					null,
					null,
					List.of(new TestCaseExecutionResult(
							1L, 1, true, SubmissionVerdict.ACCEPTED, "SAMPLE_OUT", null, 12, 512
					))
			);
		});
		SubmissionService service = createSubmissionService(stubEngine);
		User user = buildUser(10L, "student@college.edu");
		Problem problem = buildProblem(100L, "two-sum", 20);
		TestCase sample = buildTestCase(1L, 1, true, "SAMPLE_IN", "SAMPLE_OUT");

		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(user));
		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(testCaseRepository.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(100L))
				.thenReturn(List.of(sample));

		RunCodeResponse response = service.runCode(
				"two-sum",
				new CodeExecutionRequest("python", "print('SAMPLE_OUT')"),
				"student@college.edu"
		);

		assertThat(response.overallVerdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
		assertThat(response.passedCount()).isEqualTo(1);
		assertThat(response.sampleResults()).hasSize(1);
		assertThat(response.sampleResults().get(0).inputData()).isEqualTo("SAMPLE_IN");
		verifyNoInteractions(submissionRepository, userProblemSolveRepository);
		verify(userRepository, never()).incrementTotalXp(anyLong(), anyInt());
	}

	@Test
	void submitSolutionInMockModeNeverPersistsFakeAcceptedOrAwardsXp() {
		SubmissionService service = createSubmissionService(new MockCodeExecutionEngine(judge0Properties));
		User user = buildUser(10L, "student@college.edu");
		Problem problem = buildProblem(100L, "two-sum", 20);
		TestCase sample = buildTestCase(1L, 1, true, "SAMPLE_IN", "SAMPLE_OUT");
		TestCase hidden = buildTestCase(2L, 2, false, "SECRET_HIDDEN_INPUT", "SECRET_HIDDEN_OUTPUT");

		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(user));
		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(testCaseRepository.findByProblemIdOrderByOrderIndexAsc(100L))
				.thenReturn(List.of(sample, hidden));

		assertThatThrownBy(() -> service.submitSolution(
				"two-sum",
				new CodeExecutionRequest("cpp", "int main() { return 0; }"),
				"student@college.edu"
		)).isInstanceOf(ExecutionUnavailableException.class);

		verifyNoInteractions(submissionRepository, userProblemSolveRepository);
		verify(userRepository, never()).incrementTotalXp(anyLong(), anyInt());
	}

	@Test
	void submitSolutionNeverLeaksHiddenInputsExpectedOutputsOrHiddenStdoutInJson() throws Exception {
		CodeExecutionEngine stubEngine = MockCodeExecutionEngine.withHandler(judge0Properties, req ->
				new ExecutionResult(
						SubmissionVerdict.WRONG_ANSWER,
						25,
						1024,
						null,
						null,
						List.of(
								new TestCaseExecutionResult(1L, 1, true, SubmissionVerdict.ACCEPTED, "SAMPLE_OUT", null, 10, 512),
								new TestCaseExecutionResult(2L, 2, false, SubmissionVerdict.WRONG_ANSWER, "SECRET_ACTUAL_OUT", null, 25, 1024)
						)
				)
		);
		SubmissionService service = createSubmissionService(stubEngine);
		User user = buildUser(10L, "student@college.edu");
		Problem problem = buildProblem(100L, "two-sum", 20);
		TestCase sample = buildTestCase(1L, 1, true, "SAMPLE_IN", "SAMPLE_OUT");
		TestCase hidden = buildTestCase(2L, 2, false, "SECRET_HIDDEN_INPUT", "SECRET_HIDDEN_OUTPUT");

		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(user));
		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(testCaseRepository.findByProblemIdOrderByOrderIndexAsc(100L))
				.thenReturn(List.of(sample, hidden));
		when(submissionRepository.save(any(Submission.class))).thenAnswer(inv -> {
			Submission s = inv.getArgument(0);
			ReflectionTestUtils.setField(s, "id", 501L);
			return s;
		});

		SubmissionResultResponse response = service.submitSolution(
				"two-sum",
				new CodeExecutionRequest("javascript", "console.log('x');"),
				"student@college.edu"
		);

		assertThat(response.verdict()).isEqualTo(SubmissionVerdict.WRONG_ANSWER);
		assertThat(response.passedCount()).isEqualTo(1);
		assertThat(response.totalCount()).isEqualTo(2);
		assertThat(response.failedTestCaseOrder()).isEqualTo(2);
		assertThat(response.xpAwarded()).isZero();
		assertThat(response.newlySolved()).isFalse();

		String json = objectMapper.writeValueAsString(response);
		assertThat(json).doesNotContain("SECRET_HIDDEN_INPUT");
		assertThat(json).doesNotContain("SECRET_HIDDEN_OUTPUT");
		assertThat(json).doesNotContain("SECRET_ACTUAL_OUT");
		verifyNoInteractions(userProblemSolveRepository);
		verify(userRepository, never()).incrementTotalXp(anyLong(), anyInt());
	}

	@Test
	void persistenceAwardsFirstSolveXpOnceAndPreventsDuplicateXpOnRepeatSolve() {
		User user = buildUser(10L, "student@college.edu");
		Problem problem = buildProblem(100L, "two-sum", 20);
		ExecutionResult accepted = new ExecutionResult(
				SubmissionVerdict.ACCEPTED, 15, 768, null, null, List.of()
		);

		when(userRepository.findActiveByIdForUpdate(10L)).thenReturn(Optional.of(user));
		when(userProblemSolveRepository.existsByUserIdAndProblemId(10L, 100L))
				.thenReturn(false)
				.thenReturn(true);
		when(submissionRepository.save(any(Submission.class))).thenAnswer(inv -> {
			Submission s = inv.getArgument(0);
			ReflectionTestUtils.setField(s, "id", 701L);
			return s;
		});

		var firstOutcome = persistenceService.recordEvaluatedSubmission(
				user, problem, ExecutionLanguage.JAVA, "class Main {}", accepted
		);
		assertThat(firstOutcome.xpAwarded()).isEqualTo(20);
		assertThat(firstOutcome.newlySolved()).isTrue();

		ArgumentCaptor<UserProblemSolve> solveCaptor = ArgumentCaptor.forClass(UserProblemSolve.class);
		verify(userProblemSolveRepository).saveAndFlush(solveCaptor.capture());
		assertThat(solveCaptor.getValue().getXpAwarded()).isEqualTo(20);
		verify(userRepository).incrementTotalXp(10L, 20);

		var repeatOutcome = persistenceService.recordEvaluatedSubmission(
				user, problem, ExecutionLanguage.JAVA, "class Main {}", accepted
		);
		assertThat(repeatOutcome.xpAwarded()).isZero();
		assertThat(repeatOutcome.newlySolved()).isFalse();
		verify(userRepository).incrementTotalXp(10L, 20); // Still only called once
	}

	@Test
	void submissionHistoryQueriesStrictlyByAuthenticatedUsersId() {
		SubmissionService service = createSubmissionService(new MockCodeExecutionEngine(judge0Properties));
		User authenticatedUser = buildUser(42L, "alice@college.edu");
		Problem problem = buildProblem(100L, "two-sum", 10);

		Submission ownSubmission = new Submission();
		ReflectionTestUtils.setField(ownSubmission, "id", 900L);
		ownSubmission.setUser(authenticatedUser);
		ownSubmission.setProblem(problem);
		ownSubmission.setLanguage("java");
		ownSubmission.setSourceCode("class Main {}");
		ownSubmission.setVerdict(SubmissionVerdict.WRONG_ANSWER);
		ownSubmission.setExecutionTimeMs(12);
		ownSubmission.setMemoryUsedKb(256);
		ownSubmission.setXpAwarded(0);

		when(userRepository.findByEmailIgnoreCase("alice@college.edu")).thenReturn(Optional.of(authenticatedUser));
		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(submissionRepository.findByUserIdAndProblemIdOrderByCreatedAtDesc(42L, 100L))
				.thenReturn(List.of(ownSubmission));

		List<SubmissionHistoryResponse> history = service.getProblemSubmissions("two-sum", "alice@college.edu");

		assertThat(history).hasSize(1);
		assertThat(history.get(0).id()).isEqualTo(900L);
		assertThat(history.get(0).problemSlug()).isEqualTo("two-sum");
		assertThat(history.get(0).xpAwarded()).isZero();
		verify(submissionRepository).findByUserIdAndProblemIdOrderByCreatedAtDesc(42L, 100L);
	}

	@Test
	void runCodeAllowsPublishedProblemUnderActivePublishedAvailableSubject() {
		CodeExecutionEngine stubEngine = MockCodeExecutionEngine.withHandler(judge0Properties, req ->
				new ExecutionResult(
						SubmissionVerdict.ACCEPTED,
						8,
						256,
						null,
						null,
						List.of(new TestCaseExecutionResult(
								1L, 1, true, SubmissionVerdict.ACCEPTED, "OUT", null, 8, 256
						))
				)
		);
		SubmissionService service = createSubmissionService(stubEngine);
		User user = buildUser(10L, "student@college.edu");
		Problem problem = buildProblem(100L, "two-sum", 10);
		problem.getSubject().setActive(true);
		problem.getSubject().setPublished(true);
		problem.getSubject().setComingSoon(false);

		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(user));
		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(testCaseRepository.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(100L))
				.thenReturn(List.of(buildTestCase(1L, 1, true, "IN", "OUT")));

		RunCodeResponse response = service.runCode(
				"two-sum",
				new CodeExecutionRequest("python", "print('OUT')"),
				"student@college.edu"
		);
		assertThat(response.overallVerdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
	}

	@Test
	void runAndSubmitRejectInactiveUnpublishedComingSoonSubjectsAndUnpublishedProblems() {
		SubmissionService service = createSubmissionService(new MockCodeExecutionEngine(judge0Properties));
		User user = buildUser(10L, "student@college.edu");
		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(user));

		// 1. Unpublished problem (repository returns empty for findBySlugAndPublishedTrue)
		when(problemRepository.findBySlugAndPublishedTrue("draft-prob")).thenReturn(Optional.empty());
		assertThatThrownBy(() -> service.runCode("draft-prob", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu"))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> service.submitSolution("draft-prob", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu"))
				.isInstanceOf(ResourceNotFoundException.class);

		// 2. Inactive subject
		Problem inactiveSubjectProblem = buildProblem(101L, "inactive-sub-prob", 10);
		inactiveSubjectProblem.getSubject().setActive(false);
		when(problemRepository.findBySlugAndPublishedTrue("inactive-sub-prob")).thenReturn(Optional.of(inactiveSubjectProblem));
		assertThatThrownBy(() -> service.runCode("inactive-sub-prob", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu"))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> service.submitSolution("inactive-sub-prob", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu"))
				.isInstanceOf(ResourceNotFoundException.class);

		// 3. Unpublished subject
		Problem unpublishedSubjectProblem = buildProblem(102L, "unpub-sub-prob", 10);
		unpublishedSubjectProblem.getSubject().setPublished(false);
		when(problemRepository.findBySlugAndPublishedTrue("unpub-sub-prob")).thenReturn(Optional.of(unpublishedSubjectProblem));
		assertThatThrownBy(() -> service.runCode("unpub-sub-prob", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu"))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> service.submitSolution("unpub-sub-prob", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu"))
				.isInstanceOf(ResourceNotFoundException.class);

		// 4. Coming Soon subject
		Problem comingSoonSubjectProblem = buildProblem(103L, "soon-sub-prob", 10);
		comingSoonSubjectProblem.getSubject().setComingSoon(true);
		when(problemRepository.findBySlugAndPublishedTrue("soon-sub-prob")).thenReturn(Optional.of(comingSoonSubjectProblem));
		assertThatThrownBy(() -> service.runCode("soon-sub-prob", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu"))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> service.submitSolution("soon-sub-prob", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu"))
				.isInstanceOf(ResourceNotFoundException.class);

		verifyNoInteractions(testCaseRepository, submissionRepository, userProblemSolveRepository);
	}

	private SubmissionService createSubmissionService(CodeExecutionEngine engine) {
		CodeExecutionService codeExecutionService = new CodeExecutionService(engine, judge0Properties);
		return new SubmissionService(
				userRepository,
				problemRepository,
				testCaseRepository,
				submissionRepository,
				codeExecutionService,
				persistenceService
		);
	}

	private User buildUser(Long id, String email) {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", id);
		user.setFullName("Student");
		user.setUsername("student_" + id);
		user.setEmail(email);
		user.setPasswordHash("hashed");
		user.setRole(UserRole.STUDENT);
		user.setTotalXp(0);
		user.setActive(true);
		return user;
	}

	private Problem buildProblem(Long id, String slug, int xpReward) {
		Subject subject = new Subject();
		ReflectionTestUtils.setField(subject, "id", 1L);
		subject.setSlug("dsa");
		subject.setName("DSA");
		subject.setActive(true);

		Problem problem = new Problem();
		ReflectionTestUtils.setField(problem, "id", id);
		problem.setSubject(subject);
		problem.setSlug(slug);
		problem.setTitle("Two Sum");
		problem.setDifficulty(Difficulty.EASY);
		problem.setStatement("Statement");
		problem.setXpReward(xpReward);
		problem.setPublished(true);
		return problem;
	}

	private TestCase buildTestCase(Long id, int orderIndex, boolean sample, String input, String expected) {
		TestCase tc = new TestCase();
		ReflectionTestUtils.setField(tc, "id", id);
		tc.setOrderIndex(orderIndex);
		tc.setSample(sample);
		tc.setInputData(input);
		tc.setExpectedOutput(expected);
		return tc;
	}
}
