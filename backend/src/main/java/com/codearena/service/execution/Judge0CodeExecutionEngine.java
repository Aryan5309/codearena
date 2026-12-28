package com.codearena.service.execution;

import com.codearena.config.Judge0Properties;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.exception.ExecutionTransientException;
import com.codearena.exception.ExecutionUnavailableException;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.function.LongConsumer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConversionException;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * Live Judge0 CE implementation of {@link CodeExecutionEngine} using Spring {@link RestClient}.
 * Discovers language IDs dynamically from {@code GET /languages}, encodes payloads with Base64,
 * submits asynchronously via {@code POST /submissions?base64_encoded=true&wait=false}, and polls
 * tokens within bounded limits.
 */
@Component
@ConditionalOnExpression("${judge0.enabled:false} && '${app.execution.provider:judge0}'.equalsIgnoreCase('judge0')")
public class Judge0CodeExecutionEngine implements CodeExecutionEngine {

	private static final Logger log = LoggerFactory.getLogger(Judge0CodeExecutionEngine.class);

	private final RestClient restClient;
	private final Judge0Properties properties;
	private final LongConsumer sleeper;
	private final Map<ExecutionLanguage, Integer> discoveredLanguageCache = new ConcurrentHashMap<>();

	@Autowired
	public Judge0CodeExecutionEngine(
			@Qualifier("judge0RestClient") RestClient restClient,
			Judge0Properties properties
	) {
		this(restClient, properties, Judge0CodeExecutionEngine::sleepMillis);
	}

	/**
	 * Package-private constructor allowing unit tests to inject a fast no-op sleeper alongside {@code MockRestServiceServer}.
	 */
	Judge0CodeExecutionEngine(
			RestClient restClient,
			Judge0Properties properties,
			LongConsumer sleeper
	) {
		this.restClient = Objects.requireNonNull(restClient, "restClient must not be null.");
		this.properties = Objects.requireNonNull(properties, "properties must not be null.");
		this.sleeper = Objects.requireNonNull(sleeper, "sleeper must not be null.");
	}

	@Override
	public ExecutionResult execute(ExecutionRequest request) {
		return execute(request, null);
	}

	@Override
	public ExecutionResult execute(ExecutionRequest request, Runnable beforeSubmissionPost) {
		if (!properties.isEnabled()) {
			throw new ExecutionUnavailableException(
					"Code execution is currently unavailable (Judge0 execution is disabled)."
			);
		}
		if (properties.getBaseUrl() == null || properties.getBaseUrl().isBlank()) {
			throw new ExecutionUnavailableException(
					"Code execution is unavailable: JUDGE0_BASE_URL is not configured."
			);
		}
		if (properties.getBaseUrl().toLowerCase(Locale.ROOT).contains("onlinecompiler.io")
				&& (properties.getApiKey() == null || properties.getApiKey().isBlank())) {
			throw new ExecutionUnavailableException(
					"Code execution sandbox API key is not configured."
			);
		}
		if (request == null || request.testCases() == null || request.testCases().isEmpty()) {
			throw new ExecutionUnavailableException("No test cases provided for execution.");
		}

		int languageId = resolveLanguageId(request.language());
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

			Judge0SubmissionResult judge0Result = submitAndPoll(
					languageId,
					request.sourceCode(),
					testCase,
					request.cpuTimeLimitSeconds(),
					request.wallTimeLimitSeconds(),
					request.memoryLimitKb(),
					executionStartNanos,
					executionBudgetNanos
			);

			Integer statusId = judge0Result.status() != null ? judge0Result.status().id() : null;
			SubmissionVerdict caseVerdict = Judge0StatusMapper.mapStatusId(statusId);

			String decodedStdout = capOutput(
					decodeBase64(judge0Result.stdout()),
					properties.getMaxOutputChars()
			);
			String decodedStderr = capOutput(
					decodeBase64(judge0Result.stderr()),
					properties.getMaxOutputChars()
			);
			String decodedCompileOutput = capOutput(
					decodeBase64(judge0Result.compileOutput()),
					properties.getMaxOutputChars()
			);
			String decodedMessage = capOutput(
					decodeBase64(judge0Result.message()),
					properties.getMaxOutputChars()
			);

			Integer timeMs = parseTimeMs(judge0Result.time());
			if (timeMs != null && timeMs > maxTimeMs) {
				maxTimeMs = timeMs;
			}
			Integer memoryKb = judge0Result.memory();
			if (memoryKb != null && (maxMemoryKb == null || memoryKb > maxMemoryKb)) {
				maxMemoryKb = memoryKb;
			}

			String diagnosticError = firstNonBlank(decodedStderr, decodedMessage);
			if (compileOutput == null && decodedCompileOutput != null && !decodedCompileOutput.isBlank()) {
				compileOutput = decodedCompileOutput;
			}
			if (runtimeError == null
					&& caseVerdict == SubmissionVerdict.RUNTIME_ERROR
					&& diagnosticError != null) {
				runtimeError = diagnosticError;
			}

			caseResults.add(new TestCaseExecutionResult(
					testCase.testCaseId(),
					testCase.orderIndex(),
					testCase.sample(),
					caseVerdict,
					decodedStdout,
					diagnosticError,
					timeMs,
					memoryKb
			));

			// Avoid consuming additional Judge0 quota on remaining cases when compilation fails.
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

	/**
	 * Resolves a CodeArena {@link ExecutionLanguage} ID from optional config overrides or Judge0's {@code /languages} API.
	 */
	int resolveLanguageId(ExecutionLanguage language) {
		if (language == null) {
			throw new IllegalArgumentException("Language is required.");
		}

		Map<String, Integer> configuredOverrides = properties.getLanguageIds();
		if (configuredOverrides != null) {
			Integer overrideId = configuredOverrides.get(language.getKey());
			if (overrideId != null && overrideId > 0) {
				return overrideId;
			}
		}

		Integer cached = discoveredLanguageCache.get(language);
		if (cached != null) {
			return cached;
		}

		synchronized (discoveredLanguageCache) {
			cached = discoveredLanguageCache.get(language);
			if (cached != null) {
				return cached;
			}

			List<Judge0LanguageEntry> availableLanguages = fetchAvailableLanguages();
			for (ExecutionLanguage supported : ExecutionLanguage.values()) {
				selectBestLanguageId(supported, availableLanguages)
						.ifPresent(id -> discoveredLanguageCache.put(supported, id));
			}
			Integer resolved = discoveredLanguageCache.get(language);
			if (resolved == null) {
				throw new ExecutionUnavailableException(
						"Code execution is unavailable: Judge0 does not advertise support for "
								+ language.getDisplayName() + "."
				);
			}
			return resolved;
		}
	}

	private List<Judge0LanguageEntry> fetchAvailableLanguages() {
		try {
			List<Judge0LanguageEntry> languages = restClient.get()
					.uri("/languages")
					.retrieve()
					.body(new ParameterizedTypeReference<>() {
					});
			if (languages == null || languages.isEmpty()) {
				throw new ExecutionUnavailableException("Judge0 returned an empty supported languages list.");
			}
			return languages;
		} catch (RestClientResponseException ex) {
			log.warn("Judge0 language discovery failed with HTTP status {}", ex.getStatusCode().value());
			throw Judge0StatusMapper.mapHttpFailure(ex.getStatusCode().value(), ex.getResponseHeaders());
		} catch (ResourceAccessException ex) {
			log.warn("Judge0 language discovery timed out or could not reach sandbox.");
			throw new ExecutionTransientException("Code execution sandbox is unreachable or timed out.");
		} catch (HttpMessageConversionException ex) {
			log.warn("Judge0 language discovery returned a malformed response.");
			throw new ExecutionUnavailableException("Code execution sandbox returned an invalid or unreadable response.");
		} catch (RestClientException ex) {
			log.warn("Judge0 language discovery failed due to client transport or parsing error.");
			throw new ExecutionUnavailableException("Code execution sandbox communication failed.");
		}
	}

	private Optional<Integer> selectBestLanguageId(
			ExecutionLanguage target,
			List<Judge0LanguageEntry> entries
	) {
		return entries.stream()
				.filter(entry -> entry != null && entry.id() != null && entry.id() > 0 && entry.name() != null)
				.filter(entry -> Boolean.FALSE.equals(entry.isArchived()) || entry.isArchived() == null)
				.map(entry -> new LanguageCandidate(entry.id(), scoreLanguageMatch(target, entry.name())))
				.filter(candidate -> candidate.score() > 0)
				.max(Comparator.comparingInt(LanguageCandidate::score).thenComparingInt(LanguageCandidate::id))
				.map(LanguageCandidate::id);
	}

	private int scoreLanguageMatch(ExecutionLanguage target, String rawName) {
		String name = rawName.trim().toLowerCase(Locale.ROOT);
		return switch (target) {
			case JAVA -> {
				if (name.contains("javascript")) yield 0;
				if (name.equals("java") || name.startsWith("java (")) {
					yield name.contains("openjdk") ? 100 : 80;
				}
				yield 0;
			}
			case C -> {
				if (name.contains("c++") || name.contains("c#")) yield 0;
				if (name.equals("c") || name.startsWith("c (") || name.startsWith("c ")) {
					yield name.contains("gcc") ? 100 : 80;
				}
				yield 0;
			}
			case CPP -> {
				if (name.startsWith("c++") || name.contains(" c++")) {
					yield name.contains("gcc") ? 100 : 80;
				}
				yield 0;
			}
			case PYTHON -> {
				if (!name.contains("python")) yield 0;
				if (name.contains("python (3") || name.contains("python 3")) yield 100;
				if (name.contains("python (2") || name.contains("python 2")) yield 30;
				yield 60;
			}
			case JAVASCRIPT -> {
				if (name.contains("javascript") || name.contains("node.js")) yield 100;
				yield 0;
			}
		};
	}

	private Judge0SubmissionResult submitAndPoll(
			int languageId,
			String sourceCode,
			ExecutionTestCase testCase,
			int cpuTimeLimitSeconds,
			int wallTimeLimitSeconds,
			int memoryLimitKb,
			long executionStartNanos,
			long executionBudgetNanos
	) {
		Integer maxFileSizeKb = properties.getMaxFileSizeKb() > 0 ? properties.getMaxFileSizeKb() : null;
		Judge0CreateSubmissionRequest payload = new Judge0CreateSubmissionRequest(
				encodeBase64(sourceCode),
				languageId,
				encodeBase64(testCase.stdin() != null ? testCase.stdin() : ""),
				encodeBase64(testCase.expectedOutput() != null ? testCase.expectedOutput() : ""),
				cpuTimeLimitSeconds,
				wallTimeLimitSeconds,
				memoryLimitKb,
				maxFileSizeKb
		);

		Judge0SubmissionTokenResponse tokenResponse;
		try {
			tokenResponse = restClient.post()
					.uri("/submissions?base64_encoded=true&wait=false")
					.contentType(MediaType.APPLICATION_JSON)
					.body(payload)
					.retrieve()
					.body(Judge0SubmissionTokenResponse.class);
		} catch (RestClientResponseException ex) {
			log.warn("Judge0 submission failed with HTTP status {}", ex.getStatusCode().value());
			throw Judge0StatusMapper.mapHttpFailure(ex.getStatusCode().value(), ex.getResponseHeaders());
		} catch (ResourceAccessException ex) {
			log.warn("Judge0 submission timed out or could not reach sandbox.");
			throw new ExecutionTransientException("Code execution sandbox is unreachable or timed out.");
		} catch (HttpMessageConversionException ex) {
			log.warn("Judge0 submission returned a malformed response.");
			throw new ExecutionUnavailableException("Code execution sandbox returned an invalid or unreadable response.");
		} catch (RestClientException ex) {
			log.warn("Judge0 submission failed due to client transport or parsing error.");
			throw new ExecutionUnavailableException("Code execution sandbox communication failed.");
		}

		if (tokenResponse == null || tokenResponse.token() == null || tokenResponse.token().isBlank()) {
			throw new ExecutionUnavailableException("Judge0 failed to return a submission token.");
		}

		int maxAttempts = Math.max(1, properties.getMaxPollAttempts());
		long pollIntervalMs = Math.max(0L, properties.getPollIntervalMs());

		for (int attempt = 1; attempt <= maxAttempts; attempt++) {
			ensureWithinExecutionBudget(executionStartNanos, executionBudgetNanos);
			Judge0SubmissionResult pollResult = pollSubmissionOnce(tokenResponse.token());
			Integer statusId = pollResult != null && pollResult.status() != null
					? pollResult.status().id()
					: null;

			if (statusId == null) {
				throw new ExecutionUnavailableException("Judge0 returned an empty execution status.");
			}

			boolean stillPending = statusId == Judge0StatusMapper.STATUS_IN_QUEUE
					|| statusId == Judge0StatusMapper.STATUS_PROCESSING;

			if (!stillPending) {
				return pollResult;
			}

			if (attempt < maxAttempts && pollIntervalMs > 0) {
				sleeper.accept(pollIntervalMs);
			}
		}

		throw new ExecutionTransientException(
				"Code execution timed out while waiting for Judge0 queue completion."
		);
	}

	private Judge0SubmissionResult pollSubmissionOnce(String token) {
		try {
			return restClient.get()
					.uri("/submissions/{token}?base64_encoded=true", token)
					.retrieve()
					.body(Judge0SubmissionResult.class);
		} catch (RestClientResponseException ex) {
			log.warn("Judge0 poll failed with HTTP status {}", ex.getStatusCode().value());
			throw Judge0StatusMapper.mapHttpFailure(ex.getStatusCode().value(), ex.getResponseHeaders());
		} catch (ResourceAccessException ex) {
			log.warn("Judge0 poll timed out or could not reach sandbox.");
			throw new ExecutionTransientException("Code execution sandbox is unreachable or timed out.");
		} catch (HttpMessageConversionException ex) {
			log.warn("Judge0 poll returned a malformed response.");
			throw new ExecutionUnavailableException("Code execution sandbox returned an invalid or unreadable response.");
		} catch (RestClientException ex) {
			log.warn("Judge0 poll failed due to client transport or parsing error.");
			throw new ExecutionUnavailableException("Code execution sandbox communication failed.");
		}
	}

	static String encodeBase64(String value) {
		if (value == null) {
			return null;
		}
		return Base64.getEncoder().encodeToString(value.getBytes(StandardCharsets.UTF_8));
	}

	static String decodeBase64(String encoded) {
		if (encoded == null || encoded.isBlank()) {
			return null;
		}
		try {
			byte[] decodedBytes = Base64.getMimeDecoder().decode(encoded);
			return new String(decodedBytes, StandardCharsets.UTF_8);
		} catch (IllegalArgumentException ex) {
			throw new ExecutionUnavailableException("Code execution sandbox returned malformed Base64 output.");
		}
	}

	private Integer parseTimeMs(String secondsText) {
		if (secondsText == null || secondsText.isBlank()) {
			return null;
		}
		try {
			double seconds = Double.parseDouble(secondsText.trim());
			return (int) Math.max(0L, Math.round(seconds * 1000.0d));
		} catch (NumberFormatException ex) {
			return null;
		}
	}

	private void ensureWithinExecutionBudget(long executionStartNanos, long executionBudgetNanos) {
		if (executionBudgetNanos > 0 && (System.nanoTime() - executionStartNanos) >= executionBudgetNanos) {
			log.warn("Judge0 sequential execution exceeded overall server wall-time budget.");
			throw new ExecutionUnavailableException(
					"Code execution exceeded the allowed server time budget. Please try again shortly."
			);
		}
	}

	private String capOutput(String value, int maxChars) {
		if (value == null || maxChars <= 0 || value.length() <= maxChars) {
			return value;
		}
		return value.substring(0, maxChars) + "\n... [output truncated]";
	}

	private String firstNonBlank(String first, String second) {
		if (first != null && !first.isBlank()) {
			return first;
		}
		if (second != null && !second.isBlank()) {
			return second;
		}
		return null;
	}

	private static void sleepMillis(long millis) {
		try {
			Thread.sleep(millis);
		} catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			throw new ExecutionUnavailableException("Code execution polling was interrupted.");
		}
	}

	private record LanguageCandidate(int id, int score) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Judge0LanguageEntry(
			Integer id,
			String name,
			@JsonProperty("is_archived") Boolean isArchived
	) {
	}

	@JsonInclude(JsonInclude.Include.NON_NULL)
	record Judge0CreateSubmissionRequest(
			@JsonProperty("source_code") String sourceCode,
			@JsonProperty("language_id") int languageId,
			String stdin,
			@JsonProperty("expected_output") String expectedOutput,
			@JsonProperty("cpu_time_limit") int cpuTimeLimit,
			@JsonProperty("wall_time_limit") int wallTimeLimit,
			@JsonProperty("memory_limit") int memoryLimit,
			@JsonProperty("max_file_size") Integer maxFileSize
	) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Judge0SubmissionTokenResponse(String token) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Judge0Status(Integer id, String description) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Judge0SubmissionResult(
			String token,
			Judge0Status status,
			String stdout,
			String stderr,
			@JsonProperty("compile_output") String compileOutput,
			String message,
			String time,
			Integer memory
	) {
	}
}
