package com.codearena.service.execution;

import com.codearena.config.Judge0Properties;
import com.codearena.config.OneCompilerProperties;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.exception.ExecutionTransientException;
import com.codearena.exception.ExecutionUnavailableException;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConversionException;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * Live OneCompiler API ({@code POST https://api.onecompiler.com/v1/run}) implementation of
 * {@link CodeExecutionEngine}. Each test case executes in a single synchronous HTTP request
 * (no polling loop), authenticated server-side via the {@code X-API-Key} header.
 */
@Component
@ConditionalOnExpression("${judge0.enabled:false} && '${app.execution.provider:judge0}'.equalsIgnoreCase('onecompiler')")
public class OneCompilerCodeExecutionEngine implements CodeExecutionEngine {

	private static final Logger log = LoggerFactory.getLogger(OneCompilerCodeExecutionEngine.class);

	private final RestClient restClient;
	private final Judge0Properties executionFlags;
	private final OneCompilerProperties properties;

	@Autowired
	public OneCompilerCodeExecutionEngine(
			@Qualifier("oneCompilerRestClient") RestClient restClient,
			Judge0Properties executionFlags,
			OneCompilerProperties properties
	) {
		this.restClient = Objects.requireNonNull(restClient, "restClient must not be null.");
		this.executionFlags = Objects.requireNonNull(executionFlags, "executionFlags must not be null.");
		this.properties = Objects.requireNonNull(properties, "properties must not be null.");
	}

	@Override
	public ExecutionResult execute(ExecutionRequest request) {
		return execute(request, null);
	}

	@Override
	public ExecutionResult execute(ExecutionRequest request, Runnable beforeSubmissionPost) {
		if (!executionFlags.isEnabled()) {
			throw new ExecutionUnavailableException(
					"Code execution is currently unavailable (execution is disabled)."
			);
		}
		if (properties.getBaseUrl() == null || properties.getBaseUrl().isBlank()) {
			throw new ExecutionUnavailableException(
					"Code execution is unavailable: ONECOMPILER_API_URL is not configured."
			);
		}
		if (properties.getApiKey() == null || properties.getApiKey().isBlank()) {
			throw new ExecutionUnavailableException(
					"Code execution sandbox API key is not configured."
			);
		}
		if (request == null || request.testCases() == null || request.testCases().isEmpty()) {
			throw new ExecutionUnavailableException("No test cases provided for execution.");
		}

		String oneCompilerLanguage = mapLanguageId(request.language());
		String fileName = fileNameFor(request.language());
		long executionStartNanos = System.nanoTime();
		long executionBudgetNanos = properties.getMaxExecutionWallMs() > 0
				? TimeUnit.MILLISECONDS.toNanos(properties.getMaxExecutionWallMs())
				: 0L;

		List<TestCaseExecutionResult> caseResults = new ArrayList<>();
		int maxTimeMs = 0;
		Integer maxMemoryKb = null;
		String compileOutput = null;
		String runtimeError = null;

		for (ExecutionTestCase testCase : request.testCases()) {
			ensureWithinExecutionBudget(executionStartNanos, executionBudgetNanos);

			if (beforeSubmissionPost != null) {
				beforeSubmissionPost.run();
			}

			OneCompilerRunResponse response = invokeRun(oneCompilerLanguage, fileName, request.sourceCode(), testCase);

			if (isApiFailure(response)) {
				if (isTimeoutError(response.error())) {
					caseResults.add(new TestCaseExecutionResult(
							testCase.testCaseId(),
							testCase.orderIndex(),
							testCase.sample(),
							SubmissionVerdict.TIME_LIMIT_EXCEEDED,
							null,
							"Time limit exceeded.",
							parseTimeMs(response.executionTime()),
							response.memoryUsed()
					));
					continue;
				}
				throw mapApiError(response.error());
			}

			String stdout = capOutput(response.stdout(), properties.getMaxOutputChars());
			String stderr = capOutput(response.stderr(), properties.getMaxOutputChars());
			String exception = capOutput(response.exception(), properties.getMaxOutputChars());
			String errorField = capOutput(response.error(), properties.getMaxOutputChars());

			Integer timeMs = parseTimeMs(response.executionTime());
			if (timeMs != null && timeMs > maxTimeMs) {
				maxTimeMs = timeMs;
			}
			Integer memoryKb = response.memoryUsed();
			if (memoryKb != null && (maxMemoryKb == null || memoryKb > maxMemoryKb)) {
				maxMemoryKb = memoryKb;
			}

			SubmissionVerdict caseVerdict;
			String diagnosticError = firstNonBlank(stderr, exception, errorField);

			if (isTimeoutError(errorField) || isTimeoutError(exception)) {
				caseVerdict = SubmissionVerdict.TIME_LIMIT_EXCEEDED;
				diagnosticError = firstNonBlank(diagnosticError, "Time limit exceeded.");
			} else if (isCompilationError(request.language(), response)) {
				caseVerdict = SubmissionVerdict.COMPILATION_ERROR;
				if (compileOutput == null) {
					compileOutput = firstNonBlank(stderr, exception, "Compilation failed.");
				}
			} else if (hasRuntimeError(response)) {
				caseVerdict = SubmissionVerdict.RUNTIME_ERROR;
				if (runtimeError == null) {
					runtimeError = firstNonBlank(stderr, exception, "Runtime error.");
				}
			} else if (outputsMatch(stdout, testCase.expectedOutput())) {
				caseVerdict = SubmissionVerdict.ACCEPTED;
			} else {
				caseVerdict = SubmissionVerdict.WRONG_ANSWER;
			}

			caseResults.add(new TestCaseExecutionResult(
					testCase.testCaseId(),
					testCase.orderIndex(),
					testCase.sample(),
					caseVerdict,
					stdout,
					caseVerdict == SubmissionVerdict.ACCEPTED ? null : diagnosticError,
					timeMs,
					memoryKb
			));

			// Avoid consuming additional API quota on remaining cases when compilation fails.
			if (caseVerdict == SubmissionVerdict.COMPILATION_ERROR) {
				return new ExecutionResult(
						SubmissionVerdict.COMPILATION_ERROR,
						maxTimeMs,
						maxMemoryKb,
						compileOutput,
						null,
						caseResults
				);
			}
		}

		SubmissionVerdict overallVerdict = Judge0StatusMapper.aggregateVerdict(caseResults);
		return new ExecutionResult(
				overallVerdict,
				maxTimeMs,
				maxMemoryKb,
				compileOutput,
				runtimeError,
				caseResults
		);
	}

	private OneCompilerRunResponse invokeRun(
			String language,
			String fileName,
			String sourceCode,
			ExecutionTestCase testCase
	) {
		OneCompilerRunRequest payload = new OneCompilerRunRequest(
				language,
				testCase.stdin() != null ? testCase.stdin() : "",
				List.of(new OneCompilerFile(fileName, sourceCode))
		);

		try {
			OneCompilerRunResponse response = restClient.post()
					.uri("")
					.contentType(MediaType.APPLICATION_JSON)
					.body(payload)
					.retrieve()
					.body(OneCompilerRunResponse.class);
			if (response == null) {
				throw new ExecutionUnavailableException("Code execution sandbox returned an empty response.");
			}
			return response;
		} catch (RestClientResponseException ex) {
			log.warn("OneCompiler execution failed with HTTP status {}", ex.getStatusCode().value());
			throw Judge0StatusMapper.mapHttpFailure(ex.getStatusCode().value(), ex.getResponseHeaders());
		} catch (ResourceAccessException ex) {
			log.warn("OneCompiler execution timed out or could not reach sandbox.");
			throw new ExecutionTransientException("Code execution sandbox is unreachable or timed out.");
		} catch (HttpMessageConversionException ex) {
			log.warn("OneCompiler execution returned a malformed response.");
			throw new ExecutionUnavailableException("Code execution sandbox returned an invalid or unreadable response.");
		} catch (RestClientException ex) {
			log.warn("OneCompiler execution failed due to client transport or parsing error.");
			throw new ExecutionUnavailableException("Code execution sandbox communication failed.");
		}
	}

	static String mapLanguageId(ExecutionLanguage language) {
		if (language == null) {
			throw new IllegalArgumentException("Language is required.");
		}
		return switch (language) {
			case JAVA -> "java";
			case C -> "c";
			case CPP -> "cpp";
			case PYTHON -> "python";
			case JAVASCRIPT -> "javascript";
		};
	}

	static String fileNameFor(ExecutionLanguage language) {
		if (language == null) {
			throw new IllegalArgumentException("Language is required.");
		}
		return switch (language) {
			case JAVA -> "Main.java";
			case C -> "main.c";
			case CPP -> "main.cpp";
			case PYTHON -> "main.py";
			case JAVASCRIPT -> "index.js";
		};
	}

	private static boolean isApiFailure(OneCompilerRunResponse response) {
		return response.status() != null && "failed".equalsIgnoreCase(response.status().trim());
	}

	private static ExecutionUnavailableException mapApiError(String error) {
		if (error == null || error.isBlank()) {
			return new ExecutionUnavailableException("Code execution provider rejected the request.");
		}
		String lower = error.toLowerCase(Locale.ROOT);
		if (lower.contains("e002") || lower.contains("quota") || lower.contains("rate limit")) {
			return new ExecutionRateLimitedException(
					"Code execution sandbox quota or rate limit was reached. Please try again shortly.",
					60L
			);
		}
		if (lower.contains("e003") || lower.contains("e004") || lower.contains("access_token") || lower.contains("api key")) {
			return new ExecutionUnavailableException(
					"Code execution sandbox authentication or authorization failed."
			);
		}
		if (lower.contains("e005") || lower.contains("stdin too long")) {
			return new ExecutionUnavailableException(
					"Test case input exceeds the sandbox provider limit."
			);
		}
		if (lower.contains("e006") || lower.contains("unsupported language")) {
			return new ExecutionUnavailableException(
					"Selected language is not supported by the sandbox provider."
			);
		}
		return new ExecutionUnavailableException(
				"Code execution request was rejected by the sandbox provider."
		);
	}

	private static boolean isTimeoutError(String message) {
		if (message == null || message.isBlank()) {
			return false;
		}
		String lower = message.toLowerCase(Locale.ROOT);
		return lower.contains("e001")
				|| lower.contains("timed out")
				|| lower.contains("timeout");
	}

	private static boolean isCompilationError(ExecutionLanguage language, OneCompilerRunResponse response) {
		String exception = response.exception();
		String stderr = response.stderr();
		if ((exception == null || exception.isBlank()) && (stderr == null || stderr.isBlank())) {
			return false;
		}
		boolean compiledLanguage = language == ExecutionLanguage.JAVA
				|| language == ExecutionLanguage.C
				|| language == ExecutionLanguage.CPP;
		if (!compiledLanguage) {
			return false;
		}
		if (exception != null) {
			String exLower = exception.toLowerCase(Locale.ROOT);
			if (exLower.contains("compilation") || exLower.contains("compile")) {
				return true;
			}
			// OneCompiler reports GCC/javac failures with exception text like "Command failed: ..."
			// when stderr contains compiler diagnostics and executionTime is absent or 0.
			if (exLower.contains("command failed") && (exLower.contains("javac") || exLower.contains("gcc") || exLower.contains("g++"))) {
				return true;
			}
		}
		if (stderr != null && !stderr.isBlank()
				&& (response.stdout() == null || response.stdout().isBlank())
				&& (response.executionTime() == null || response.executionTime() == 0)) {
			String errLower = stderr.toLowerCase(Locale.ROOT);
			return errLower.contains("error:")
					|| errLower.contains("fatal error:")
					|| errLower.contains("cannot find symbol")
					|| errLower.contains("undefined reference")
					|| errLower.contains("syntax error");
		}
		return false;
	}

	private static boolean hasRuntimeError(OneCompilerRunResponse response) {
		if (response.exception() != null && !response.exception().isBlank()) {
			return true;
		}
		// Some runtimes emit stderr with empty stdout and no explicit exception string on failure.
		return response.stderr() != null
				&& !response.stderr().isBlank()
				&& (response.stdout() == null || response.stdout().isBlank());
	}

	/**
	 * Compares actual stdout to expected output using online-judge text normalization:
	 * normalizes CRLF/CR to LF, trims trailing horizontal whitespace per line, and drops trailing blank lines.
	 */
	static boolean outputsMatch(String actual, String expected) {
		return normalizeOutput(actual).equals(normalizeOutput(expected));
	}

	static String normalizeOutput(String raw) {
		if (raw == null) {
			return "";
		}
		String lf = raw.replace("\r\n", "\n").replace('\r', '\n');
		String[] lines = lf.split("\n", -1);
		StringBuilder[] trimmedLines = Arrays.stream(lines)
				.map(line -> new StringBuilder(stripTrailingSpaces(line)))
				.toArray(StringBuilder[]::new);

		int lastNonEmpty = trimmedLines.length - 1;
		while (lastNonEmpty >= 0 && trimmedLines[lastNonEmpty].isEmpty()) {
			lastNonEmpty--;
		}
		if (lastNonEmpty < 0) {
			return "";
		}
		StringBuilder result = new StringBuilder();
		for (int i = 0; i <= lastNonEmpty; i++) {
			if (i > 0) {
				result.append('\n');
			}
			result.append(trimmedLines[i]);
		}
		return result.toString();
	}

	private static String stripTrailingSpaces(String line) {
		int end = line.length();
		while (end > 0) {
			char c = line.charAt(end - 1);
			if (c == ' ' || c == '\t') {
				end--;
			} else {
				break;
			}
		}
		return line.substring(0, end);
	}

	private static Integer parseTimeMs(Integer rawMs) {
		if (rawMs == null || rawMs < 0) {
			return null;
		}
		return rawMs;
	}

	private void ensureWithinExecutionBudget(long executionStartNanos, long executionBudgetNanos) {
		if (executionBudgetNanos > 0 && (System.nanoTime() - executionStartNanos) >= executionBudgetNanos) {
			log.warn("OneCompiler sequential execution exceeded overall server wall-time budget.");
			throw new ExecutionUnavailableException(
					"Code execution exceeded the allowed server time budget. Please try again shortly."
			);
		}
	}

	private static String capOutput(String value, int maxChars) {
		if (value == null || maxChars <= 0 || value.length() <= maxChars) {
			return value;
		}
		return value.substring(0, maxChars) + "\n... [output truncated]";
	}

	private static String firstNonBlank(String... values) {
		for (String value : values) {
			if (value != null && !value.isBlank()) {
				return value;
			}
		}
		return null;
	}

	record OneCompilerRunRequest(
			String language,
			String stdin,
			List<OneCompilerFile> files
	) {
	}

	record OneCompilerFile(
			String name,
			String content
	) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record OneCompilerRunResponse(
			String stdout,
			String stderr,
			String exception,
			String status,
			String error,
			Integer compilationTime,
			Integer executionTime,
			Integer memoryUsed
	) {
	}
}
