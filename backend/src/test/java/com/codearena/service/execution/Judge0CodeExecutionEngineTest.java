package com.codearena.service.execution;

import com.codearena.config.Judge0ClientConfig;
import com.codearena.config.Judge0Properties;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.exception.ExecutionUnavailableException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.web.client.RestClientAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class Judge0CodeExecutionEngineTest {

	private static final String BASE_URL = "https://judge0.local.test";
	private static final String LANGUAGES_JSON = """
			[
			  {"id": 50, "name": "C (GCC 9.2.0)", "is_archived": false},
			  {"id": 54, "name": "C++ (GCC 9.2.0)", "is_archived": false},
			  {"id": 70, "name": "Python (2.7.17)", "is_archived": false},
			  {"id": 71, "name": "Python (3.8.1)", "is_archived": false},
			  {"id": 91, "name": "Java (JDK 17.0.6)", "is_archived": false},
			  {"id": 93, "name": "JavaScript (Node.js 18.15.0)", "is_archived": false}
			]
			""";

	private Judge0Properties properties;
	private MockRestServiceServer mockServer;
	private Judge0CodeExecutionEngine engine;

	@BeforeEach
	void setUp() {
		properties = new Judge0Properties();
		properties.setEnabled(true);
		properties.setBaseUrl(BASE_URL);
		properties.setMaxPollAttempts(3);
		properties.setPollIntervalMs(0);

		RestClient.Builder builder = RestClient.builder()
				.baseUrl(BASE_URL)
				.defaultHeader("X-Auth-Token", "test-secret");
		mockServer = MockRestServiceServer.bindTo(builder).build();
		engine = new Judge0CodeExecutionEngine(builder.build(), properties, millis -> {
		});
	}

	@Test
	void discoversLanguagesDynamicallyAndPrefersPython3OverPython2() {
		mockServer.expect(once(), requestTo(BASE_URL + "/languages"))
				.andExpect(method(HttpMethod.GET))
				.andExpect(header("X-Auth-Token", "test-secret"))
				.andRespond(withSuccess(LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		assertThat(engine.resolveLanguageId(ExecutionLanguage.PYTHON)).isEqualTo(71);
		assertThat(engine.resolveLanguageId(ExecutionLanguage.JAVA)).isEqualTo(91);
		assertThat(engine.resolveLanguageId(ExecutionLanguage.C)).isEqualTo(50);
		assertThat(engine.resolveLanguageId(ExecutionLanguage.CPP)).isEqualTo(54);
		assertThat(engine.resolveLanguageId(ExecutionLanguage.JAVASCRIPT)).isEqualTo(93);

		// Subsequent resolutions hit in-memory cache without another /languages HTTP call.
		mockServer.verify();
	}

	@Test
	void encodesAndDecodesUtf8AndMultilineMimeBase64Correctly() {
		String original = "Hello, आर्यन!\n0 1";
		String encoded = Judge0CodeExecutionEngine.encodeBase64(original);
		assertThat(encoded).isEqualTo(Base64.getEncoder().encodeToString(original.getBytes(StandardCharsets.UTF_8)));

		String wrapped = encoded.substring(0, 8) + "\n" + encoded.substring(8);
		assertThat(Judge0CodeExecutionEngine.decodeBase64(wrapped)).isEqualTo(original);
		assertThat(Judge0CodeExecutionEngine.decodeBase64(null)).isNull();
		assertThat(Judge0CodeExecutionEngine.decodeBase64("   ")).isNull();
	}

	@Test
	void executesAsyncSubmissionWithBase64AndPollsUntilAccepted() {
		String sourceCode = "print(sum(map(int, input().split())))";
		String stdin = "4 9";
		String expectedOut = "13";

		mockServer.expect(once(), requestTo(BASE_URL + "/languages"))
				.andRespond(withSuccess(LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andExpect(method(HttpMethod.POST))
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
				.andExpect(jsonPath("$.language_id").value(71))
				.andExpect(jsonPath("$.source_code").value(Judge0CodeExecutionEngine.encodeBase64(sourceCode)))
				.andExpect(jsonPath("$.stdin").value(Judge0CodeExecutionEngine.encodeBase64(stdin)))
				.andExpect(jsonPath("$.expected_output").value(Judge0CodeExecutionEngine.encodeBase64(expectedOut)))
				.andRespond(withSuccess("{\"token\":\"tok-accepted-1\"}", MediaType.APPLICATION_JSON));

		mockServer.expect(once(), requestTo(BASE_URL + "/submissions/tok-accepted-1?base64_encoded=true"))
				.andRespond(withSuccess("{\"token\":\"tok-accepted-1\",\"status\":{\"id\":1,\"description\":\"In Queue\"}}", MediaType.APPLICATION_JSON));

		String stdoutB64 = Judge0CodeExecutionEngine.encodeBase64("13");
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions/tok-accepted-1?base64_encoded=true"))
				.andRespond(withSuccess("""
						{
						  "token": "tok-accepted-1",
						  "status": {"id": 3, "description": "Accepted"},
						  "stdout": "%s",
						  "time": "0.024",
						  "memory": 2048
						}
						""".formatted(stdoutB64), MediaType.APPLICATION_JSON));

		ExecutionResult result = engine.execute(new ExecutionRequest(
				ExecutionLanguage.PYTHON,
				sourceCode,
				List.of(new ExecutionTestCase(1L, 1, true, stdin, expectedOut)),
				2, 5, 256000
		));

		assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
		assertThat(result.executionTimeMs()).isEqualTo(24);
		assertThat(result.memoryUsedKb()).isEqualTo(2048);
		assertThat(result.testCaseResults()).hasSize(1);
		assertThat(result.testCaseResults().get(0).actualOutput()).isEqualTo("13");
		mockServer.verify();
	}

	@Test
	void mapsWrongAnswerRuntimeErrorAndTimeLimitExceededAccurately() {
		mockServer.expect(once(), requestTo(BASE_URL + "/languages"))
				.andRespond(withSuccess(LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		// Case 1: Wrong Answer (4)
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-wa\"}", MediaType.APPLICATION_JSON));
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions/tok-wa?base64_encoded=true"))
				.andRespond(withSuccess("""
						{"status":{"id":4,"description":"Wrong Answer"},"stdout":"%s","time":"0.011","memory":1024}
						""".formatted(Judge0CodeExecutionEngine.encodeBase64("999")), MediaType.APPLICATION_JSON));

		// Case 2: Runtime Error (11 NZEC)
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-re\"}", MediaType.APPLICATION_JSON));
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions/tok-re?base64_encoded=true"))
				.andRespond(withSuccess("""
						{"status":{"id":11,"description":"Runtime Error (NZEC)"},"stderr":"%s","time":"0.019","memory":4096}
						""".formatted(Judge0CodeExecutionEngine.encodeBase64("Exception in thread main")), MediaType.APPLICATION_JSON));

		// Case 3: Time Limit Exceeded (5)
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-tle\"}", MediaType.APPLICATION_JSON));
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions/tok-tle?base64_encoded=true"))
				.andRespond(withSuccess("""
						{"status":{"id":5,"description":"Time Limit Exceeded"},"time":"2.001","memory":4096}
						""", MediaType.APPLICATION_JSON));

		ExecutionResult waResult = engine.execute(singleJavaRequest());
		assertThat(waResult.overallVerdict()).isEqualTo(SubmissionVerdict.WRONG_ANSWER);

		ExecutionResult reResult = engine.execute(singleJavaRequest());
		assertThat(reResult.overallVerdict()).isEqualTo(SubmissionVerdict.RUNTIME_ERROR);
		assertThat(reResult.runtimeError()).isEqualTo("Exception in thread main");

		ExecutionResult tleResult = engine.execute(singleJavaRequest());
		assertThat(tleResult.overallVerdict()).isEqualTo(SubmissionVerdict.TIME_LIMIT_EXCEEDED);
		assertThat(tleResult.executionTimeMs()).isEqualTo(2001);
		mockServer.verify();
	}

	@Test
	void compilationErrorStopsImmediatelyWithoutEvaluatingRemainingCases() {
		mockServer.expect(once(), requestTo(BASE_URL + "/languages"))
				.andRespond(withSuccess(LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-ce\"}", MediaType.APPLICATION_JSON));
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions/tok-ce?base64_encoded=true"))
				.andRespond(withSuccess("""
						{"status":{"id":6,"description":"Compilation Error"},"compile_output":"%s"}
						""".formatted(Judge0CodeExecutionEngine.encodeBase64("Main.java:3: error: ';' expected")), MediaType.APPLICATION_JSON));

		ExecutionResult result = engine.execute(new ExecutionRequest(
				ExecutionLanguage.JAVA,
				"class Main {}",
				List.of(
						new ExecutionTestCase(1L, 1, true, "1", "1"),
						new ExecutionTestCase(2L, 2, false, "2", "2")
				),
				2, 5, 256000
		));

		assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.COMPILATION_ERROR);
		assertThat(result.compileOutput()).isEqualTo("Main.java:3: error: ';' expected");
		assertThat(result.testCaseResults()).hasSize(1);
		mockServer.verify();
	}

	@Test
	void throwsExecutionUnavailableOnPollingTimeoutHttp429AndHttp5xx() {
		mockServer.expect(once(), requestTo(BASE_URL + "/languages"))
				.andRespond(withSuccess(LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		// Scenario A: Polling timeout (remains In Queue across maxPollAttempts = 3)
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-slow\"}", MediaType.APPLICATION_JSON));
		for (int i = 0; i < 3; i++) {
			mockServer.expect(once(), requestTo(BASE_URL + "/submissions/tok-slow?base64_encoded=true"))
					.andRespond(withSuccess("{\"status\":{\"id\":2,\"description\":\"Processing\"}}", MediaType.APPLICATION_JSON));
		}

		// Scenario B: HTTP 429 rate limit
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

		// Scenario C: HTTP 503 upstream error
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

		assertThatThrownBy(() -> engine.execute(singleJavaRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("timed out");

		assertThatThrownBy(() -> engine.execute(singleJavaRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("rate-limited");

		assertThatThrownBy(() -> engine.execute(singleJavaRequest()))
				.isInstanceOf(ExecutionUnavailableException.class);

		mockServer.verify();
	}

	@Test
	void disabledOrUnconfiguredJudge0ThrowsExecutionUnavailableWithoutHttpCalls() {
		properties.setEnabled(false);
		assertThatThrownBy(() -> engine.execute(singleJavaRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("disabled");

		properties.setEnabled(true);
		properties.setBaseUrl("  ");
		assertThatThrownBy(() -> engine.execute(singleJavaRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("JUDGE0_BASE_URL");

		// Zero HTTP expectations should have been invoked.
		mockServer.verify();
	}

	@Test
	void stopsExecutionSafelyWhenOverallServerWallTimeBudgetIsExceeded() {
		Judge0Properties budgetedProps = new Judge0Properties();
		budgetedProps.setEnabled(true);
		budgetedProps.setBaseUrl(BASE_URL);
		budgetedProps.setMaxPollAttempts(5);
		budgetedProps.setPollIntervalMs(35);
		budgetedProps.setMaxExecutionWallMs(25L);

		RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		Judge0CodeExecutionEngine budgetedEngine = new Judge0CodeExecutionEngine(
				builder.build(),
				budgetedProps,
				millis -> {
					try {
						Thread.sleep(millis);
					} catch (InterruptedException ex) {
						Thread.currentThread().interrupt();
					}
				}
		);

		server.expect(once(), requestTo(BASE_URL + "/languages"))
				.andRespond(withSuccess(LANGUAGES_JSON, MediaType.APPLICATION_JSON));
		server.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-budget-1\"}", MediaType.APPLICATION_JSON));
		server.expect(once(), requestTo(BASE_URL + "/submissions/tok-budget-1?base64_encoded=true"))
				.andRespond(withSuccess("{\"status\":{\"id\":2,\"description\":\"Processing\"}}", MediaType.APPLICATION_JSON));

		// Case 2 must never be submitted once the 25 ms wall budget expires during Case 1 polling.
		ExecutionRequest multiCase = new ExecutionRequest(
				ExecutionLanguage.JAVA,
				"class Main {}",
				List.of(
						new ExecutionTestCase(1L, 1, true, "1", "1"),
						new ExecutionTestCase(2L, 2, false, "2", "2")
				),
				2, 5, 256000
		);

		assertThatThrownBy(() -> budgetedEngine.execute(multiCase))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("server time budget");

		server.verify();
	}

	@Test
	void executesAllFiveLanguagesAgainstOnlineCompilerEndpointFormatWithXAuthToken() {
		String onlineCompilerUrl = "https://api.onlinecompiler.io/api/judge0";
		String dummyTestToken = "dummy-mock-token-not-real";
		Judge0Properties ocProps = new Judge0Properties();
		ocProps.setEnabled(true);
		ocProps.setBaseUrl(onlineCompilerUrl);
		ocProps.setApiKeyHeader("X-Auth-Token");
		ocProps.setApiKey(dummyTestToken);
		ocProps.setMaxPollAttempts(3);
		ocProps.setPollIntervalMs(0);

		RestClient.Builder builder = RestClient.builder()
				.baseUrl(onlineCompilerUrl)
				.defaultHeader("X-Auth-Token", dummyTestToken);
		MockRestServiceServer ocServer = MockRestServiceServer.bindTo(builder).build();
		Judge0CodeExecutionEngine ocEngine = new Judge0CodeExecutionEngine(builder.build(), ocProps, millis -> {
		});

		ocServer.expect(once(), requestTo(onlineCompilerUrl + "/languages"))
				.andExpect(method(HttpMethod.GET))
				.andExpect(header("X-Auth-Token", dummyTestToken))
				.andRespond(withSuccess(LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		record LangSample(ExecutionLanguage language, int expectedId, String sourceCode) {
		}
		List<LangSample> samples = List.of(
				new LangSample(ExecutionLanguage.C, 50, "#include <stdio.h>\nint main(){printf(\"13\");return 0;}"),
				new LangSample(ExecutionLanguage.CPP, 54, "#include <iostream>\nint main(){std::cout<<13;return 0;}"),
				new LangSample(ExecutionLanguage.JAVA, 91, "class Main{public static void main(String[]a){System.out.print(13);}}"),
				new LangSample(ExecutionLanguage.PYTHON, 71, "print(13)"),
				new LangSample(ExecutionLanguage.JAVASCRIPT, 93, "console.log(13)")
		);

		for (LangSample sample : samples) {
			String token = "tok-" + sample.language().getKey();
			ocServer.expect(once(), requestTo(onlineCompilerUrl + "/submissions?base64_encoded=true&wait=false"))
					.andExpect(method(HttpMethod.POST))
					.andExpect(header("X-Auth-Token", dummyTestToken))
					.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
					.andExpect(jsonPath("$.language_id").value(sample.expectedId()))
					.andExpect(jsonPath("$.source_code").value(Judge0CodeExecutionEngine.encodeBase64(sample.sourceCode())))
					.andExpect(jsonPath("$.cpu_time_limit").value(2))
					.andExpect(jsonPath("$.wall_time_limit").value(5))
					.andExpect(jsonPath("$.memory_limit").value(256000))
					.andExpect(jsonPath("$.max_file_size").value(1024))
					.andRespond(withSuccess("{\"token\":\"" + token + "\"}", MediaType.APPLICATION_JSON));

			ocServer.expect(once(), requestTo(onlineCompilerUrl + "/submissions/" + token + "?base64_encoded=true"))
					.andExpect(method(HttpMethod.GET))
					.andExpect(header("X-Auth-Token", dummyTestToken))
					.andRespond(withSuccess("""
							{"token":"%s","status":{"id":3,"description":"Accepted"},"stdout":"%s","time":"0.015","memory":3072}
							""".formatted(token, Judge0CodeExecutionEngine.encodeBase64("13")), MediaType.APPLICATION_JSON));
		}

		// Register upstream error expectation before invoking actual requests
		ocServer.expect(once(), requestTo(onlineCompilerUrl + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withStatus(HttpStatus.BAD_GATEWAY).body("secret-upstream-detail " + dummyTestToken));

		for (LangSample sample : samples) {
			ExecutionResult result = ocEngine.execute(new ExecutionRequest(
					sample.language(),
					sample.sourceCode(),
					List.of(new ExecutionTestCase(1L, 1, true, "4 9", "13")),
					2, 5, 256000
			));
			assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
			assertThat(result.testCaseResults().get(0).actualOutput()).isEqualTo("13");
		}

		// Verify missing ONLINECOMPILER_API_KEY fails closed on onlinecompiler.io without HTTP calls
		ocProps.setApiKey("");
		assertThatThrownBy(() -> ocEngine.execute(singleJavaRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("API key is not configured");

		// Verify upstream auth/rate-limit/5xx error messages never leak API keys or raw bodies
		ocProps.setApiKey(dummyTestToken);
		assertThatThrownBy(() -> ocEngine.execute(singleJavaRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.satisfies(ex -> {
					assertThat(ex.getMessage()).doesNotContain(dummyTestToken);
					assertThat(ex.getMessage()).doesNotContain("secret-upstream-detail");
				});

		ocServer.verify();
	}

	@Test
	void rpmPermitHookRunsExactlyOncePerSubmissionPostAndSkipsUnusedOnCompileError() {
		mockServer.expect(once(), requestTo(BASE_URL + "/languages"))
				.andRespond(withSuccess(LANGUAGES_JSON, MediaType.APPLICATION_JSON));

		// 3-case ACCEPTED submission -> 3 POST /submissions, 6 GET polls -> hook MUST fire exactly 3 times!
		for (int i = 1; i <= 3; i++) {
			String tok = "tok-rpm-" + i;
			mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
					.andRespond(withSuccess("{\"token\":\"" + tok + "\"}", MediaType.APPLICATION_JSON));
			mockServer.expect(once(), requestTo(BASE_URL + "/submissions/" + tok + "?base64_encoded=true"))
					.andRespond(withSuccess("{\"status\":{\"id\":2,\"description\":\"Processing\"}}", MediaType.APPLICATION_JSON));
			mockServer.expect(once(), requestTo(BASE_URL + "/submissions/" + tok + "?base64_encoded=true"))
					.andRespond(withSuccess("{\"status\":{\"id\":3,\"description\":\"Accepted\"},\"stdout\":\""
							+ Judge0CodeExecutionEngine.encodeBase64("ok") + "\",\"time\":\"0.010\"}", MediaType.APPLICATION_JSON));
		}

		// 3-case COMPILATION_ERROR submission -> short-circuits after case 1 -> hook MUST fire exactly 1 time!
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions?base64_encoded=true&wait=false"))
				.andRespond(withSuccess("{\"token\":\"tok-ce-rpm\"}", MediaType.APPLICATION_JSON));
		mockServer.expect(once(), requestTo(BASE_URL + "/submissions/tok-ce-rpm?base64_encoded=true"))
				.andRespond(withSuccess("{\"status\":{\"id\":6,\"description\":\"Compilation Error\"},\"compile_output\":\""
						+ Judge0CodeExecutionEngine.encodeBase64("error") + "\"}", MediaType.APPLICATION_JSON));

		ExecutionRequest threeCases = new ExecutionRequest(
				ExecutionLanguage.JAVA,
				"class Main {}",
				List.of(
						new ExecutionTestCase(1L, 1, true, "1", "ok"),
						new ExecutionTestCase(2L, 2, false, "2", "ok"),
						new ExecutionTestCase(3L, 3, false, "3", "ok")
				),
				2, 5, 256000
		);

		java.util.concurrent.atomic.AtomicInteger acceptedPermits = new java.util.concurrent.atomic.AtomicInteger();
		ExecutionResult accepted = engine.execute(threeCases, acceptedPermits::incrementAndGet);
		assertThat(accepted.overallVerdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
		assertThat(acceptedPermits.get()).isEqualTo(3);

		java.util.concurrent.atomic.AtomicInteger cePermits = new java.util.concurrent.atomic.AtomicInteger();
		ExecutionResult ce = engine.execute(threeCases, cePermits::incrementAndGet);
		assertThat(ce.overallVerdict()).isEqualTo(SubmissionVerdict.COMPILATION_ERROR);
		assertThat(cePermits.get()).isEqualTo(1);

		mockServer.verify();
	}

	@Test
	void springContextSelectsMockByDefaultAndJudge0WhenEnabled() {
		ApplicationContextRunner contextRunner = new ApplicationContextRunner()
				.withConfiguration(AutoConfigurations.of(RestClientAutoConfiguration.class))
				.withUserConfiguration(
						Judge0Properties.class,
						Judge0ClientConfig.class,
						MockCodeExecutionEngine.class,
						Judge0CodeExecutionEngine.class
				);

		contextRunner.run(context -> {
			assertThat(context).hasSingleBean(CodeExecutionEngine.class);
			assertThat(context).hasSingleBean(MockCodeExecutionEngine.class);
			assertThat(context).doesNotHaveBean(Judge0CodeExecutionEngine.class);
		});

		contextRunner.withPropertyValues("judge0.enabled=true", "judge0.base-url=https://judge0.local.test")
				.run(context -> {
					assertThat(context).hasSingleBean(CodeExecutionEngine.class);
					assertThat(context).hasSingleBean(Judge0CodeExecutionEngine.class);
					assertThat(context).doesNotHaveBean(MockCodeExecutionEngine.class);
				});
	}

	private ExecutionRequest singleJavaRequest() {
		return new ExecutionRequest(
				ExecutionLanguage.JAVA,
				"public class Main { public static void main(String[] a) {} }",
				List.of(new ExecutionTestCase(1L, 1, true, "1 2", "3")),
				2, 5, 256000
		);
	}
}
