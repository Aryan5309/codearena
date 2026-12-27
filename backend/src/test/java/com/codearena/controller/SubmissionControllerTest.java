package com.codearena.controller;

import com.codearena.config.Judge0Properties;
import com.codearena.dto.RunCodeResponse;
import com.codearena.dto.SubmissionHistoryResponse;
import com.codearena.dto.SubmissionJobResponse;
import com.codearena.dto.SubmissionResultResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.SubmissionJobStatus;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.TestCase;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.security.JwtService;
import com.codearena.service.SubmissionPersistenceService;
import com.codearena.service.SubmissionService;
import com.codearena.service.execution.CodeExecutionService;
import com.codearena.service.execution.MockCodeExecutionEngine;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(SubmissionController.class)
@Import(GlobalExceptionHandler.class)
@AutoConfigureMockMvc(addFilters = false)
class SubmissionControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private SubmissionService submissionService;

	@MockitoBean
	private JwtService jwtService;

	@MockitoBean
	private ProblemRepository problemRepository;

	@MockitoBean
	private TestCaseRepository testCaseRepository;

	@MockitoBean
	private SubmissionRepository submissionRepository;

	@MockitoBean
	private UserProblemSolveRepository userProblemSolveRepository;

	@MockitoBean
	private UserRepository userRepository;

	@Test
	void runCodeReturns503WhenMockExecutionIsUnavailable() throws Exception {
		when(submissionService.runCode(eq("two-sum"), any(), eq("rohan@college.edu")))
				.thenThrow(new ExecutionUnavailableException(
						"Code execution is currently unavailable in mock mode (Judge0 execution is disabled)."
				));

		mockMvc.perform(post("/api/problems/two-sum/run")
						.principal(new UsernamePasswordAuthenticationToken("rohan@college.edu", null))
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"class Main {}"}
								"""))
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.status").value(503))
				.andExpect(jsonPath("$.error").value("Service Unavailable"))
				.andExpect(jsonPath("$.message").value(
						"Code execution is currently unavailable in mock mode (Judge0 execution is disabled)."
				));
	}

	@Test
	void endToEndMockExecutionStackReturns503WithNoExternalCalls() throws Exception {
		Judge0Properties properties = new Judge0Properties();
		MockCodeExecutionEngine mockEngine = new MockCodeExecutionEngine(properties);
		CodeExecutionService codeExecutionService = new CodeExecutionService(mockEngine, properties);
		SubmissionPersistenceService persistenceService = new SubmissionPersistenceService(
				submissionRepository, userProblemSolveRepository, userRepository
		);
		SubmissionService realService = new SubmissionService(
				userRepository, problemRepository, testCaseRepository, submissionRepository,
				codeExecutionService, persistenceService
		);

		User user = new User();
		ReflectionTestUtils.setField(user, "id", 1L);
		user.setEmail("rohan@college.edu");
		user.setRole(UserRole.STUDENT);
		user.setActive(true);

		Subject subject = new Subject();
		subject.setSlug("dsa");
		subject.setActive(true);

		Problem problem = new Problem();
		ReflectionTestUtils.setField(problem, "id", 10L);
		problem.setSubject(subject);
		problem.setSlug("two-sum");
		problem.setDifficulty(Difficulty.EASY);
		problem.setPublished(true);
		problem.setXpReward(10);

		TestCase sample = new TestCase();
		ReflectionTestUtils.setField(sample, "id", 100L);
		sample.setSample(true);
		sample.setOrderIndex(1);
		sample.setInputData("4 9");
		sample.setExpectedOutput("0 1");

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));
		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(testCaseRepository.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(10L)).thenReturn(List.of(sample));
		when(testCaseRepository.findByProblemIdOrderByOrderIndexAsc(10L)).thenReturn(List.of(sample));

		when(submissionService.runCode(eq("two-sum"), any(), eq("rohan@college.edu")))
				.thenAnswer(inv -> realService.runCode("two-sum", inv.getArgument(1), "rohan@college.edu"));
		when(submissionService.submitSolution(eq("two-sum"), any(), eq("rohan@college.edu")))
				.thenAnswer(inv -> realService.submitSolution("two-sum", inv.getArgument(1), "rohan@college.edu"));

		mockMvc.perform(post("/api/problems/two-sum/run")
						.principal(new UsernamePasswordAuthenticationToken("rohan@college.edu", null))
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"python","sourceCode":"print(1)"}
								"""))
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.status").value(503));

		// Async submit endpoint enqueues durably with 202 Accepted (mocked service returns null here)
		mockMvc.perform(post("/api/problems/two-sum/submit")
						.principal(new UsernamePasswordAuthenticationToken("rohan@college.edu", null))
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"python","sourceCode":"print(1)"}
								"""))
				.andExpect(status().isAccepted());
	}

	@Test
	void runCodeRejectsBlankSourceCodeWith400() throws Exception {
		mockMvc.perform(post("/api/problems/two-sum/run")
						.principal(new UsernamePasswordAuthenticationToken("rohan@college.edu", null))
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"   "}
								"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400));
	}

	@Test
	void submitSolutionRejectsUnsupportedLanguageWith400() throws Exception {
		when(submissionService.enqueueSubmission(eq("two-sum"), any(), eq("rohan@college.edu"), any()))
				.thenThrow(new IllegalArgumentException("Unsupported language 'ruby'."));

		mockMvc.perform(post("/api/problems/two-sum/submit")
						.principal(new UsernamePasswordAuthenticationToken("rohan@college.edu", null))
						.header("Idempotency-Key", "req-unsupported-lang")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"ruby","sourceCode":"puts 1"}
								"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.message").value("Unsupported language 'ruby'."));
	}

	@Test
	void submitSolutionReturns202AcceptedQueuedJobWithoutHiddenTestFields() throws Exception {
		when(submissionService.enqueueSubmission(eq("two-sum"), any(), eq("rohan@college.edu"), eq("idem-123")))
				.thenReturn(new SubmissionJobResponse(
						7L, null, "two-sum", "java", SubmissionJobStatus.QUEUED, null,
						null, null, null, null, null, 0, false, null, null, null,
						1L, 0, 3, null, Instant.now(), null, null
				));

		mockMvc.perform(post("/api/problems/two-sum/submit")
						.principal(new UsernamePasswordAuthenticationToken("rohan@college.edu", null))
						.header("Idempotency-Key", "idem-123")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"class Main {}"}
								"""))
				.andExpect(status().isAccepted())
				.andExpect(jsonPath("$.jobId").value(7))
				.andExpect(jsonPath("$.status").value("QUEUED"))
				.andExpect(jsonPath("$.queuePosition").value(1))
				.andExpect(jsonPath("$.xpAwarded").value(0))
				.andExpect(jsonPath("$.inputData").doesNotExist())
				.andExpect(jsonPath("$.expectedOutput").doesNotExist())
				.andExpect(jsonPath("$.actualOutput").doesNotExist());
	}

	@Test
	void getSubmissionJobReturnsOwnedJobStatus() throws Exception {
		when(submissionService.getSubmissionJob("two-sum", 7L, "rohan@college.edu"))
				.thenReturn(new SubmissionJobResponse(
						7L, 12L, "two-sum", "java", SubmissionJobStatus.COMPLETED, SubmissionVerdict.WRONG_ANSWER,
						1, 3, 2, 18, 1024, 0, false, null, null, null,
						null, 1, 3, null, Instant.now(), Instant.now(), Instant.now()
				));

		mockMvc.perform(get("/api/problems/two-sum/submissions/jobs/7")
						.principal(new UsernamePasswordAuthenticationToken("rohan@college.edu", null)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.submissionId").value(12))
				.andExpect(jsonPath("$.status").value("COMPLETED"))
				.andExpect(jsonPath("$.verdict").value("WRONG_ANSWER"))
				.andExpect(jsonPath("$.passedCount").value(1))
				.andExpect(jsonPath("$.totalCount").value(3))
				.andExpect(jsonPath("$.failedTestCaseOrder").value(2))
				.andExpect(jsonPath("$.inputData").doesNotExist())
				.andExpect(jsonPath("$.expectedOutput").doesNotExist());
	}

	@Test
	void getSubmissionsReturnsAuthenticatedUsersHistory() throws Exception {
		when(submissionService.getProblemSubmissions("two-sum", "rohan@college.edu"))
				.thenReturn(List.of(new SubmissionHistoryResponse(
						5L, "two-sum", "cpp", SubmissionVerdict.COMPILATION_ERROR, 0, null, 0, Instant.now()
				)));

		mockMvc.perform(get("/api/problems/two-sum/submissions")
						.principal(new UsernamePasswordAuthenticationToken("rohan@college.edu", null)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].id").value(5))
				.andExpect(jsonPath("$[0].verdict").value("COMPILATION_ERROR"))
				.andExpect(jsonPath("$[0].xpAwarded").value(0));
	}

	@Test
	void runCodeReturnsSampleResultsOnlyWhenEngineSucceeds() throws Exception {
		when(submissionService.runCode(eq("two-sum"), any(), eq("rohan@college.edu")))
				.thenReturn(new RunCodeResponse(
						"two-sum", "c", SubmissionVerdict.ACCEPTED, 1, 1, 8, 512, null, List.of()
				));

		mockMvc.perform(post("/api/problems/two-sum/run")
						.principal(new UsernamePasswordAuthenticationToken("rohan@college.edu", null))
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"c","sourceCode":"int main(){return 0;}"}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.overallVerdict").value("ACCEPTED"));
	}
}
