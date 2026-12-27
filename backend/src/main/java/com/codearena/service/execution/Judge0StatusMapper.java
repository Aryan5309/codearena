package com.codearena.service.execution;

import com.codearena.entity.SubmissionVerdict;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.exception.ExecutionTransientException;
import com.codearena.exception.ExecutionUnavailableException;
import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import org.springframework.http.HttpHeaders;

/**
 * Maps Judge0 CE status codes and sandbox infrastructure errors to CodeArena verdicts
 * and service-unavailable exceptions.
 */
public final class Judge0StatusMapper {

	public static final int STATUS_IN_QUEUE = 1;
	public static final int STATUS_PROCESSING = 2;
	public static final int STATUS_ACCEPTED = 3;
	public static final int STATUS_WRONG_ANSWER = 4;
	public static final int STATUS_TIME_LIMIT_EXCEEDED = 5;
	public static final int STATUS_COMPILATION_ERROR = 6;
	public static final int STATUS_RUNTIME_ERROR_MIN = 7;
	public static final int STATUS_RUNTIME_ERROR_MAX = 12;
	public static final int STATUS_INTERNAL_ERROR = 13;
	public static final int STATUS_EXEC_FORMAT_ERROR = 14;

	private Judge0StatusMapper() {
	}

	/**
	 * Converts a Judge0 status ID into a {@link SubmissionVerdict}, throwing
	 * {@link ExecutionUnavailableException} for queue timeouts and sandbox internal errors
	 * so infrastructure failures are never persisted as student failures.
	 */
	public static SubmissionVerdict mapStatusId(Integer statusId) {
		if (statusId == null) {
			throw new ExecutionUnavailableException("Code execution sandbox returned an empty status.");
		}
		if (statusId == STATUS_IN_QUEUE || statusId == STATUS_PROCESSING) {
			throw new ExecutionTransientException("Code execution timed out while waiting for sandbox completion.");
		}
		if (statusId == STATUS_ACCEPTED) {
			return SubmissionVerdict.ACCEPTED;
		}
		if (statusId == STATUS_WRONG_ANSWER) {
			return SubmissionVerdict.WRONG_ANSWER;
		}
		if (statusId == STATUS_TIME_LIMIT_EXCEEDED) {
			return SubmissionVerdict.TIME_LIMIT_EXCEEDED;
		}
		if (statusId == STATUS_COMPILATION_ERROR) {
			return SubmissionVerdict.COMPILATION_ERROR;
		}
		if (statusId >= STATUS_RUNTIME_ERROR_MIN && statusId <= STATUS_RUNTIME_ERROR_MAX) {
			return SubmissionVerdict.RUNTIME_ERROR;
		}
		if (statusId == STATUS_INTERNAL_ERROR || statusId == STATUS_EXEC_FORMAT_ERROR) {
			throw new ExecutionUnavailableException("Code execution sandbox encountered an internal error.");
		}
		throw new ExecutionUnavailableException("Code execution sandbox returned an unrecognized status.");
	}

	/**
	 * Translates external sandbox HTTP failures (client configuration/auth rejections, rate limits,
	 * upstream 5xx, network timeouts) into a student-safe {@link ExecutionUnavailableException}
	 * mapped to HTTP 503 without leaking provider credentials or internal error bodies.
	 */
	public static ExecutionUnavailableException mapHttpFailure(int httpStatusCode) {
		return mapHttpFailure(httpStatusCode, null);
	}

	public static ExecutionUnavailableException mapHttpFailure(int httpStatusCode, HttpHeaders responseHeaders) {
		if (httpStatusCode == 400 || httpStatusCode == 422) {
			return new ExecutionUnavailableException(
					"Code execution request was rejected by the sandbox provider."
			);
		}
		if (httpStatusCode == 401 || httpStatusCode == 403) {
			return new ExecutionUnavailableException(
					"Code execution sandbox authentication or authorization failed."
			);
		}
		if (httpStatusCode == 404) {
			return new ExecutionUnavailableException(
					"Code execution sandbox endpoint or submission was not found."
			);
		}
		if (httpStatusCode == 429) {
			long retryAfterSeconds = parseRetryAfterSeconds(responseHeaders);
			return new ExecutionRateLimitedException(
					"Code execution sandbox is temporarily rate-limited. Please try again shortly.",
					retryAfterSeconds
			);
		}
		if (httpStatusCode >= 500) {
			return new ExecutionTransientException(
					"Code execution sandbox is temporarily unavailable. Please try again later."
			);
		}
		return new ExecutionUnavailableException(
				"Code execution sandbox is temporarily unavailable. Please try again later."
		);
	}

	/**
	 * Safely parses standard HTTP Retry-After header (delta-seconds or RFC-1123 HTTP-date),
	 * clamped to [0, 120] seconds to prevent unbounded stalls.
	 */
	public static long parseRetryAfterSeconds(HttpHeaders headers) {
		if (headers == null) {
			return 0L;
		}
		String raw = headers.getFirst(HttpHeaders.RETRY_AFTER);
		if (raw == null || raw.isBlank()) {
			return 0L;
		}
		String trimmed = raw.trim();
		try {
			long seconds = Long.parseLong(trimmed);
			return Math.max(0L, Math.min(120L, seconds));
		} catch (NumberFormatException ignored) {
			// Fall through to HTTP-date parsing
		}
		try {
			Instant target = DateTimeFormatter.RFC_1123_DATE_TIME.parse(trimmed, Instant::from);
			long seconds = Duration.between(Instant.now(), target).toSeconds();
			return Math.max(0L, Math.min(120L, seconds));
		} catch (DateTimeParseException ignored) {
			return 0L;
		}
	}

	/**
	 * Computes the overall submission verdict across ordered test-case results.
	 */
	public static SubmissionVerdict aggregateVerdict(List<TestCaseExecutionResult> results) {
		if (results == null || results.isEmpty()) {
			throw new ExecutionUnavailableException("Code execution produced no test-case results.");
		}
		if (results.stream().anyMatch(r -> r.verdict() == SubmissionVerdict.COMPILATION_ERROR)) {
			return SubmissionVerdict.COMPILATION_ERROR;
		}
		if (results.stream().anyMatch(r -> r.verdict() == SubmissionVerdict.RUNTIME_ERROR)) {
			return SubmissionVerdict.RUNTIME_ERROR;
		}
		if (results.stream().anyMatch(r -> r.verdict() == SubmissionVerdict.TIME_LIMIT_EXCEEDED)) {
			return SubmissionVerdict.TIME_LIMIT_EXCEEDED;
		}
		if (results.stream().anyMatch(r -> r.verdict() == SubmissionVerdict.WRONG_ANSWER)) {
			return SubmissionVerdict.WRONG_ANSWER;
		}
		return SubmissionVerdict.ACCEPTED;
	}
}
