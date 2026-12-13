package com.codearena.service.execution;

import com.codearena.config.Judge0ClientConfig;
import com.codearena.config.Judge0Properties;
import com.codearena.dto.CodeExecutionRequest;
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
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.SubmissionPersistenceService;
import com.codearena.service.SubmissionService;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.io.IOException;
import java.net.SocketTimeoutException;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.web.client.RestClientAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@ExtendWith(OutputCaptureExtension.class)
class OnlineCompilerIntegrationTest {

	private static final String ONLINECOMPILER_BASE_URL = "https://api.onlinecompiler.io/api/judge0";
	private static final String DUMMY_SECRET_TOKEN = "unit-test-dummy-onlinecompiler-token-value";

	// Exact verified subset from GET https://api.onlinecompiler.io/api/judge0/languages
	private static final String VERIFIED_ONLINECOMPILER_LANGUAGES_JSON = """
			[
			  {"id": 113, "name": "Python (3.14)"},
			  {"id": 103, "name": "C (GCC 15)"},
			  {"id": 105, "name": "C++ (GCC 15)"},
			  {"id": 91, "name": "Java (OpenJDK 25)"},
			  {"id": 102, "name": "JavaScript (Node.js 24)"},
			  {"id": 101, "name": "TypeScript (Deno 2)"},
			  {"id": 51, "name": "C# (.NET 10)"}
			]
			""";

	@Test
	void contextStartsWithoutApiKeyWhenDisabledAndConfiguresXAuthTokenWhenEnabled() {
		ApplicationContextRunner runner = new ApplicationContextRunner()
				.withConfiguration(AutoConfigurations.of(RestClientAutoConfiguration.class))
				.withUserConfiguration(
						PropertiesConfig.class,
						Judge0ClientConfig.class,
						MockCodeExecutionEngine.class,
						Judge0CodeExecutionEngine.class
				);

		// Disabled by default: starts cleanly even when ONLINECOMPILER_API_KEY is absent
		runner.run(context -> {
			assertThat(context).hasSingleBean(MockCodeExecutionEngine.class);
			assertThat(context).doesNotHaveBean(Judge0CodeExecutionEngine.class);
			assertThat(context).doesNotHaveBean("judge0RestClient");
		});

		// Enabled: wires configured OnlineCompiler base URL and X-Auth-Token header
		runner.withPropertyValues(
				"judge0.enabled=true",
				"judge0.base-url=" + ONLINECOMPILER_BASE_URL + "/",
				"judge0.api-key-header=X-Auth-Token",
				"judge0.api-key=" + DUMMY_SECRET_TOKEN
		).run(context -> {
			assertThat(context).hasSingleBean(Judge0CodeExecutionEngine.class);
			assertThat(context).hasSingleBean(RestClient.class);

			Judge0Properties props = context.getBean(Judge0Properties.class);
			assertThat(props.getApiKeyHeader()).isEqualTo("X-Auth-Token");
		});
	}

	@Test
	void resolvesAllFiveVerifiedOnlineCompilerLanguageIdsAndUsesXAuthTokenHeader() {
		RestClient.Builder builder = createConfiguredBuilder();
		MockRestServiceServer mockServer = MockRestServiceServer.bindTo(builder).build();
		Judge0CodeExecutionEngine engine = createEngine(builder);

		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/languages"))
				.andExpect(method(HttpMethod.GET))
				.andExpect(header("X-Auth-Token", DUMMY_SECRET_TOKEN))
				.andRespond(withSuccess(VERIFIED_ONLINECOMPILER_LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		assertThat(engine.resolveLanguageId(ExecutionLanguage.C)).isEqualTo(103);
		assertThat(engine.resolveLanguageId(ExecutionLanguage.CPP)).isEqualTo(105);
		assertThat(engine.resolveLanguageId(ExecutionLanguage.JAVA)).isEqualTo(91);
		assertThat(engine.resolveLanguageId(ExecutionLanguage.PYTHON)).isEqualTo(113);
		assertThat(engine.resolveLanguageId(ExecutionLanguage.JAVASCRIPT)).isEqualTo(102);

		mockServer.verify();
	}

	@Test
	void handlesHttp400Through503TimeoutsMalformedResponsesWithoutExposingApiKeyInLogsOrErrors(
			CapturedOutput output
	) {
		RestClient.Builder builder = createConfiguredBuilder();
		MockRestServiceServer mockServer = MockRestServiceServer.bindTo(builder).build();
		Judge0CodeExecutionEngine engine = createEngine(builder);

		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/languages"))
				.andRespond(withSuccess(VERIFIED_ONLINECOMPILER_LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		HttpStatus[] errorStatuses = {
				HttpStatus.BAD_REQUEST,
				HttpStatus.UNAUTHORIZED,
				HttpStatus.FORBIDDEN,
				HttpStatus.NOT_FOUND,
				HttpStatus.TOO_MANY_REQUESTS,
				HttpStatus.INTERNAL_SERVER_ERROR,
				HttpStatus.BAD_GATEWAY,
				HttpStatus.SERVICE_UNAVAILABLE
		};

		for (HttpStatus status : errorStatuses) {
			mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions?base64_encoded=true&wait=false"))
					.andExpect(header("X-Auth-Token", DUMMY_SECRET_TOKEN))
					.andRespond(withStatus(status));

			assertThatThrownBy(() -> engine.execute(samplePythonRequest()))
					.isInstanceOf(ExecutionUnavailableException.class)
					.satisfies(ex -> assertThat(ex.getMessage()).doesNotContain(DUMMY_SECRET_TOKEN));

			mockServer.verify();
			mockServer.reset();
		}

		// Connection / Socket timeout
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withException(new IOException(new SocketTimeoutException("connect timed out"))));
		assertThatThrownBy(() -> engine.execute(samplePythonRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("unreachable or timed out");
		mockServer.verify();
		mockServer.reset();

		// Malformed non-JSON response
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("<html>502 Bad Gateway</html>", MediaType.TEXT_HTML));
		assertThatThrownBy(() -> engine.execute(samplePythonRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.satisfies(ex -> assertThat(ex.getMessage()).doesNotContain(DUMMY_SECRET_TOKEN));
		mockServer.verify();
		mockServer.reset();

		// Missing status on poll
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-no-status\"}", MediaType.APPLICATION_JSON));
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions/tok-no-status?base64_encoded=true"))
				.andRespond(withSuccess("{\"token\":\"tok-no-status\"}", MediaType.APPLICATION_JSON));
		assertThatThrownBy(() -> engine.execute(samplePythonRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("empty execution status");

		mockServer.verify();
		assertThat(output.getAll()).doesNotContain(DUMMY_SECRET_TOKEN);
	}

	@Test
	void boundsExcessiveStdoutAndSendsMaxFileSizeLimit() {
		RestClient.Builder builder = createConfiguredBuilder();
		MockRestServiceServer mockServer = MockRestServiceServer.bindTo(builder).build();
		Judge0Properties props = onlineCompilerProps();
		props.setMaxOutputChars(64);
		props.setMaxFileSizeKb(512);
		Judge0CodeExecutionEngine engine = new Judge0CodeExecutionEngine(builder.build(), props, ms -> {
		});

		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/languages"))
				.andRespond(withSuccess(VERIFIED_ONLINECOMPILER_LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andExpect(jsonPath("$.max_file_size").value(512))
				.andRespond(withSuccess("{\"token\":\"tok-big-out\"}", MediaType.APPLICATION_JSON));

		String hugeStdout = "A".repeat(200);
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions/tok-big-out?base64_encoded=true"))
				.andRespond(withSuccess("""
						{"status":{"id":3,"description":"Accepted"},"stdout":"%s","time":"0.015","memory":1024}
						""".formatted(Judge0CodeExecutionEngine.encodeBase64(hugeStdout)), MediaType.APPLICATION_JSON));

		ExecutionResult result = engine.execute(samplePythonRequest());
		assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
		assertThat(result.testCaseResults().get(0).actualOutput()).hasSizeLessThan(120);
		assertThat(result.testCaseResults().get(0).actualOutput()).contains("[output truncated]");
		mockServer.verify();
	}

	@Test
	void submissionFlowWithOnlineCompilerProtectsHiddenTestsSkipsXpOnFailureAndAwardsXpOnce() throws Exception {
		RestClient.Builder builder = createConfiguredBuilder();
		MockRestServiceServer mockServer = MockRestServiceServer.bindTo(builder).build();
		Judge0CodeExecutionEngine engine = createEngine(builder);
		CodeExecutionService codeExecutionService = new CodeExecutionService(engine, onlineCompilerProps());

		UserRepository userRepo = mock(UserRepository.class);
		ProblemRepository problemRepo = mock(ProblemRepository.class);
		TestCaseRepository testCaseRepo = mock(TestCaseRepository.class);
		SubmissionRepository submissionRepo = mock(SubmissionRepository.class);
		UserProblemSolveRepository solveRepo = mock(UserProblemSolveRepository.class);

		SubmissionPersistenceService persistenceService = new SubmissionPersistenceService(
				submissionRepo, solveRepo, userRepo
		);
		SubmissionService submissionService = new SubmissionService(
				userRepo, problemRepo, testCaseRepo, submissionRepo, codeExecutionService, persistenceService
		);

		User user = new User();
		ReflectionTestUtils.setField(user, "id", 15L);
		user.setEmail("student@college.edu");
		user.setRole(UserRole.STUDENT);
		user.setActive(true);

		Subject subject = new Subject();
		ReflectionTestUtils.setField(subject, "id", 1L);
		subject.setSlug("dsa");
		subject.setName("DSA");
		subject.setActive(true);

		Problem problem = new Problem();
		ReflectionTestUtils.setField(problem, "id", 10L);
		problem.setSubject(subject);
		problem.setSlug("two-sum");
		problem.setTitle("Two Sum");
		problem.setDifficulty(Difficulty.EASY);
		problem.setXpReward(10);
		problem.setPublished(true);

		TestCase sample = new TestCase();
		ReflectionTestUtils.setField(sample, "id", 1L);
		sample.setSample(true);
		sample.setOrderIndex(1);
		sample.setInputData("4 9");
		sample.setExpectedOutput("0 1");

		TestCase hidden = new TestCase();
		ReflectionTestUtils.setField(hidden, "id", 2L);
		hidden.setSample(false);
		hidden.setOrderIndex(2);
		hidden.setInputData("SECRET_HIDDEN_INPUT_VALUE");
		hidden.setExpectedOutput("SECRET_HIDDEN_EXPECTED_VALUE");

		when(userRepo.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(user));
		when(userRepo.findActiveByIdForUpdate(15L)).thenReturn(Optional.of(user));
		when(problemRepo.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(testCaseRepo.findByProblemIdOrderByOrderIndexAsc(10L)).thenReturn(List.of(sample, hidden));

		AtomicInteger submissionIds = new AtomicInteger(100);
		when(submissionRepo.save(any(Submission.class))).thenAnswer(inv -> {
			Submission s = inv.getArgument(0);
			ReflectionTestUtils.setField(s, "id", (long) submissionIds.incrementAndGet());
			return s;
		});

		// 1. Provider HTTP 503 failure -> must NOT save submission or award XP
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/languages"))
				.andRespond(withSuccess(VERIFIED_ONLINECOMPILER_LANGUAGES_JSON, MediaType.APPLICATION_JSON));
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

		assertThatThrownBy(() -> submissionService.submitSolution(
				"two-sum",
				new CodeExecutionRequest("python", "print('0 1')"),
				"student@college.edu"
		)).isInstanceOf(ExecutionUnavailableException.class);
		verifyNoInteractions(submissionRepo, solveRepo);
		verify(userRepo, never()).incrementTotalXp(anyLong(), anyInt());
		mockServer.verify();
		mockServer.reset();

		// 2. Hidden failure -> saves WA submission with 0 XP and leaks zero hidden test strings
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-s1\"}", MediaType.APPLICATION_JSON));
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions/tok-s1?base64_encoded=true"))
				.andRespond(withSuccess("""
						{"status":{"id":3,"description":"Accepted"},"stdout":"%s","time":"0.01","memory":512}
						""".formatted(Judge0CodeExecutionEngine.encodeBase64("0 1")), MediaType.APPLICATION_JSON));

		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-h1\"}", MediaType.APPLICATION_JSON));
		mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions/tok-h1?base64_encoded=true"))
				.andRespond(withSuccess("""
						{"status":{"id":4,"description":"Wrong Answer"},"stdout":"%s","time":"0.01","memory":512}
						""".formatted(Judge0CodeExecutionEngine.encodeBase64("SECRET_STUDENT_ACTUAL")), MediaType.APPLICATION_JSON));

		SubmissionResultResponse wa = submissionService.submitSolution(
				"two-sum",
				new CodeExecutionRequest("python", "print('0 1')"),
				"student@college.edu"
		);
		assertThat(wa.verdict()).isEqualTo(SubmissionVerdict.WRONG_ANSWER);
		assertThat(wa.xpAwarded()).isZero();
		String waJson = new ObjectMapper().registerModule(new JavaTimeModule()).writeValueAsString(wa);
		assertThat(waJson).doesNotContain("SECRET_HIDDEN_INPUT_VALUE");
		assertThat(waJson).doesNotContain("SECRET_HIDDEN_EXPECTED_VALUE");
		assertThat(waJson).doesNotContain("SECRET_STUDENT_ACTUAL");
		mockServer.verify();
		mockServer.reset();

		// 3. Two accepted submissions -> XP awarded strictly once
		when(solveRepo.existsByUserIdAndProblemId(15L, 10L)).thenReturn(false).thenReturn(true);
		for (int attempt = 1; attempt <= 2; attempt++) {
			for (int tc = 1; tc <= 2; tc++) {
				String tok = "tok-ac-" + attempt + "-" + tc;
				mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions?base64_encoded=true&wait=false"))
						.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
						.andRespond(withSuccess("{\"token\":\"" + tok + "\"}", MediaType.APPLICATION_JSON));
				mockServer.expect(once(), requestTo(ONLINECOMPILER_BASE_URL + "/submissions/" + tok + "?base64_encoded=true"))
						.andRespond(withSuccess("""
								{"status":{"id":3,"description":"Accepted"},"stdout":"%s","time":"0.01","memory":512}
								""".formatted(Judge0CodeExecutionEngine.encodeBase64("ok")), MediaType.APPLICATION_JSON));
			}
		}

		SubmissionResultResponse firstAc = submissionService.submitSolution(
				"two-sum", new CodeExecutionRequest("python", "print('ok')"), "student@college.edu"
		);
		SubmissionResultResponse secondAc = submissionService.submitSolution(
				"two-sum", new CodeExecutionRequest("python", "print('ok')"), "student@college.edu"
		);

		assertThat(firstAc.verdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
		assertThat(firstAc.xpAwarded()).isEqualTo(10);
		assertThat(firstAc.newlySolved()).isTrue();

		assertThat(secondAc.verdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
		assertThat(secondAc.xpAwarded()).isZero();
		assertThat(secondAc.newlySolved()).isFalse();

		verify(userRepo).incrementTotalXp(15L, 10);
		mockServer.verify();
	}

	private Judge0Properties onlineCompilerProps() {
		Judge0Properties props = new Judge0Properties();
		props.setEnabled(true);
		props.setBaseUrl(ONLINECOMPILER_BASE_URL);
		props.setApiKeyHeader("X-Auth-Token");
		props.setApiKey(DUMMY_SECRET_TOKEN);
		props.setMaxPollAttempts(3);
		props.setPollIntervalMs(0);
		return props;
	}

	private RestClient.Builder createConfiguredBuilder() {
		return RestClient.builder()
				.baseUrl(ONLINECOMPILER_BASE_URL)
				.defaultHeader("Accept", MediaType.APPLICATION_JSON_VALUE)
				.defaultHeader("X-Auth-Token", DUMMY_SECRET_TOKEN);
	}

	private Judge0CodeExecutionEngine createEngine(RestClient.Builder builder) {
		return new Judge0CodeExecutionEngine(builder.build(), onlineCompilerProps(), millis -> {
		});
	}

	private ExecutionRequest samplePythonRequest() {
		return new ExecutionRequest(
				ExecutionLanguage.PYTHON,
				"print(1)",
				List.of(new ExecutionTestCase(1L, 1, true, "1", "1")),
				2, 5, 256000
		);
	}

	@EnableConfigurationProperties(Judge0Properties.class)
	static class PropertiesConfig {
	}
}
