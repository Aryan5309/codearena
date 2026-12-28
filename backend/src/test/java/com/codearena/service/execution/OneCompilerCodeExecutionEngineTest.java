package com.codearena.service.execution;

import com.codearena.config.Judge0ClientConfig;
import com.codearena.config.Judge0Properties;
import com.codearena.config.OneCompilerClientConfig;
import com.codearena.config.OneCompilerProperties;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.exception.ExecutionTransientException;
import com.codearena.exception.ExecutionUnavailableException;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.web.client.RestClientAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class OneCompilerCodeExecutionEngineTest {

	private static final String BASE_URL = "https://onecompiler.local.test/v1/run";
	private static final String TEST_API_KEY = "test-onecompiler-key-123";

	private Judge0Properties executionFlags;
	private OneCompilerProperties properties;
	private MockRestServiceServer server;
	private OneCompilerCodeExecutionEngine engine;

	@BeforeEach
	void setUp() {
		executionFlags = new Judge0Properties();
		executionFlags.setEnabled(true);

		properties = new OneCompilerProperties();
		properties.setBaseUrl(BASE_URL);
		properties.setApiKey(TEST_API_KEY);
		properties.setMaxOutputChars(100);

		RestClient.Builder builder = RestClient.builder()
				.baseUrl(BASE_URL)
				.defaultHeader("X-API-Key", TEST_API_KEY);
		server = MockRestServiceServer.bindTo(builder).build();
		engine = new OneCompilerCodeExecutionEngine(builder.build(), executionFlags, properties);
	}

	@ParameterizedTest
	@CsvSource({
			"JAVA, java, Main.java",
			"C, c, main.c",
			"CPP, cpp, main.cpp",
			"PYTHON, python, main.py",
			"JAVASCRIPT, javascript, index.js"
	})
	void executesAllFiveLanguagesAndAcceptsMatchingOutput(
			ExecutionLanguage language,
			String expectedProviderLanguage,
			String expectedFileName
	) {
		server.expect(once(), requestTo(BASE_URL))
				.andExpect(method(HttpMethod.POST))
				.andExpect(header("X-API-Key", TEST_API_KEY))
				.andExpect(jsonPath("$.language").value(expectedProviderLanguage))
				.andExpect(jsonPath("$.stdin").value("Peter"))
				.andExpect(jsonPath("$.files[0].name").value(expectedFileName))
				.andExpect(jsonPath("$.files[0].content").value("code-content"))
				.andRespond(withSuccess("""
						{
						  "stdout": "Hello Peter\\r\\n",
						  "stderr": null,
						  "exception": null,
						  "status": "success",
						  "compilationTime": 0,
						  "executionTime": 14,
						  "memoryUsed": 9384
						}
						""", MediaType.APPLICATION_JSON));

		AtomicInteger permits = new AtomicInteger();
		ExecutionResult result = engine.execute(
				request(language, "code-content", List.of(tc(1L, 0, true, "Peter", "Hello Peter"))),
				permits::incrementAndGet
		);

		server.verify();
		assertThat(permits.get()).isEqualTo(1);
		assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
		assertThat(result.executionTimeMs()).isEqualTo(14);
		assertThat(result.memoryUsedKb()).isEqualTo(9384);
		assertThat(result.testCaseResults()).hasSize(1);
		assertThat(result.testCaseResults().get(0).verdict()).isEqualTo(SubmissionVerdict.ACCEPTED);
	}

	@Test
	void returnsWrongAnswerWhenNormalizedOutputDiffers() {
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withSuccess("""
						{
						  "stdout": "42\\n",
						  "stderr": null,
						  "exception": null,
						  "status": "success",
						  "executionTime": 5,
						  "memoryUsed": 4096
						}
						""", MediaType.APPLICATION_JSON));

		ExecutionResult result = engine.execute(
				request(ExecutionLanguage.PYTHON, "print(42)", List.of(tc(1L, 0, true, "", "43")))
		);

		server.verify();
		assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.WRONG_ANSWER);
		assertThat(result.testCaseResults().get(0).actualOutput()).isEqualTo("42\n");
	}

	@Test
	void shortCircuitsOnCompilationErrorForCompiledLanguages() {
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withSuccess("""
						{
						  "stdout": null,
						  "stderr": "Main.java:3: error: ';' expected",
						  "exception": "Compilation failed",
						  "status": "success",
						  "compilationTime": 120,
						  "executionTime": 0,
						  "memoryUsed": 0
						}
						""", MediaType.APPLICATION_JSON));

		AtomicInteger permits = new AtomicInteger();
		ExecutionResult result = engine.execute(
				request(
						ExecutionLanguage.JAVA,
						"public class Main {}",
						List.of(
								tc(1L, 0, true, "1", "1"),
								tc(2L, 1, false, "2", "2")
						)
				),
				permits::incrementAndGet
		);

		server.verify();
		assertThat(permits.get()).isEqualTo(1);
		assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.COMPILATION_ERROR);
		assertThat(result.compileOutput()).contains("error: ';' expected");
		assertThat(result.testCaseResults()).hasSize(1);
	}

	@Test
	void mapsRuntimeErrorFromException() {
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withSuccess("""
						{
						  "stdout": "",
						  "stderr": "ZeroDivisionError: division by zero",
						  "exception": "Command failed",
						  "status": "success",
						  "executionTime": 12,
						  "memoryUsed": 8192
						}
						""", MediaType.APPLICATION_JSON));

		ExecutionResult result = engine.execute(
				request(ExecutionLanguage.PYTHON, "print(1/0)", List.of(tc(1L, 0, true, "", "0")))
		);

		server.verify();
		assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.RUNTIME_ERROR);
		assertThat(result.runtimeError()).contains("ZeroDivisionError");
	}

	@Test
	void mapsTimeoutErrorCodeE001ToTimeLimitExceeded() {
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withSuccess("""
						{
						  "status": "success",
						  "error": "E001: operation timed out"
						}
						""", MediaType.APPLICATION_JSON));

		ExecutionResult result = engine.execute(
				request(ExecutionLanguage.PYTHON, "while True: pass", List.of(tc(1L, 0, true, "", "")))
		);

		server.verify();
		assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.TIME_LIMIT_EXCEEDED);
	}

	@Test
	void mapsHttp429ToExecutionRateLimitedException() {
		HttpHeaders headers = new HttpHeaders();
		headers.set(HttpHeaders.RETRY_AFTER, "15");
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).headers(headers));

		assertThatThrownBy(() -> engine.execute(
				request(ExecutionLanguage.PYTHON, "print(1)", List.of(tc(1L, 0, true, "", "1")))
		))
				.isInstanceOf(ExecutionRateLimitedException.class)
				.satisfies(ex -> assertThat(((ExecutionRateLimitedException) ex).getRetryAfterSeconds()).isEqualTo(15L));

		server.verify();
	}

	@Test
	void mapsApiLevelFailedResponsesWithoutLeakingKey() {
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withSuccess("""
						{"status": "failed", "error": "E002: API quota exceeded"}
						""", MediaType.APPLICATION_JSON));
		assertThatThrownBy(() -> engine.execute(
				request(ExecutionLanguage.PYTHON, "print(1)", List.of(tc(1L, 0, true, "", "1")))
		)).isInstanceOf(ExecutionRateLimitedException.class);

		server.reset();
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withSuccess("""
						{"status": "failed", "error": "E003: invalid access_token test-onecompiler-key-123"}
						""", MediaType.APPLICATION_JSON));
		assertThatThrownBy(() -> engine.execute(
				request(ExecutionLanguage.PYTHON, "print(1)", List.of(tc(1L, 0, true, "", "1")))
		))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("authentication")
				.hasMessageNotContaining(TEST_API_KEY);

		server.reset();
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withSuccess("""
						{"status": "failed", "error": "E005: stdin too long"}
						""", MediaType.APPLICATION_JSON));
		assertThatThrownBy(() -> engine.execute(
				request(ExecutionLanguage.PYTHON, "print(1)", List.of(tc(1L, 0, true, "", "1")))
		)).isInstanceOf(ExecutionUnavailableException.class).hasMessageContaining("input");

		server.reset();
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withSuccess("""
						{"status": "failed", "error": "E006: unsupported language xyz"}
						""", MediaType.APPLICATION_JSON));
		assertThatThrownBy(() -> engine.execute(
				request(ExecutionLanguage.PYTHON, "print(1)", List.of(tc(1L, 0, true, "", "1")))
		)).isInstanceOf(ExecutionUnavailableException.class).hasMessageContaining("not supported");
	}

	@Test
	void mapsHttp500ToExecutionTransientException() {
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));

		assertThatThrownBy(() -> engine.execute(
				request(ExecutionLanguage.PYTHON, "print(1)", List.of(tc(1L, 0, true, "", "1")))
		)).isInstanceOf(ExecutionTransientException.class);
	}

	@Test
	void truncatesOversizedStdoutAndNormalizesTrailingWhitespace() {
		String longOutput = "x".repeat(150);
		server.expect(once(), requestTo(BASE_URL))
				.andRespond(withSuccess("{\"status\":\"success\",\"stdout\":\"" + longOutput + "\"}", MediaType.APPLICATION_JSON));

		ExecutionResult result = engine.execute(
				request(ExecutionLanguage.PYTHON, "print('x'*150)", List.of(tc(1L, 0, true, "", "x")))
		);
		assertThat(result.testCaseResults().get(0).actualOutput()).endsWith("[output truncated]");
		assertThat(OneCompilerCodeExecutionEngine.outputsMatch("1  \r\n2\t\r\n\r\n", "1\n2")).isTrue();
		assertThat(OneCompilerCodeExecutionEngine.outputsMatch("1\n2", "1\n3")).isFalse();
	}

	@Test
	void rejectsMissingApiKeyWithoutOutboundCall() {
		properties.setApiKey("  ");
		assertThatThrownBy(() -> engine.execute(
				request(ExecutionLanguage.PYTHON, "print(1)", List.of(tc(1L, 0, true, "", "1")))
		)).isInstanceOf(ExecutionUnavailableException.class).hasMessageContaining("API key");
	}

	@Test
	void activatesExactlyOneExecutionEngineBeanPerProviderConfig() {
		ApplicationContextRunner runner = new ApplicationContextRunner()
				.withConfiguration(AutoConfigurations.of(RestClientAutoConfiguration.class))
				.withUserConfiguration(
						Judge0Properties.class,
						OneCompilerProperties.class,
						Judge0ClientConfig.class,
						OneCompilerClientConfig.class,
						MockCodeExecutionEngine.class,
						Judge0CodeExecutionEngine.class,
						OneCompilerCodeExecutionEngine.class
				);

		runner.withPropertyValues("judge0.enabled=false")
				.run(ctx -> {
					assertThat(ctx).hasSingleBean(CodeExecutionEngine.class);
					assertThat(ctx.getBean(CodeExecutionEngine.class)).isInstanceOf(MockCodeExecutionEngine.class);
				});

		runner.withPropertyValues("judge0.enabled=true", "app.execution.provider=judge0")
				.run(ctx -> {
					assertThat(ctx).hasSingleBean(CodeExecutionEngine.class);
					assertThat(ctx.getBean(CodeExecutionEngine.class)).isInstanceOf(Judge0CodeExecutionEngine.class);
				});

		runner.withPropertyValues(
				"judge0.enabled=true",
				"app.execution.provider=onecompiler",
				"onecompiler.api-key=secret-test"
		).run(ctx -> {
			assertThat(ctx).hasSingleBean(CodeExecutionEngine.class);
			assertThat(ctx.getBean(CodeExecutionEngine.class)).isInstanceOf(OneCompilerCodeExecutionEngine.class);
		});
	}

	private static ExecutionRequest request(
			ExecutionLanguage language,
			String code,
			List<ExecutionTestCase> testCases
	) {
		return new ExecutionRequest(language, code, testCases, 2, 5, 256000);
	}

	private static ExecutionTestCase tc(Long id, int orderIndex, boolean sample, String stdin, String expected) {
		return new ExecutionTestCase(id, orderIndex, sample, stdin, expected);
	}
}
