package com.codearena.exception;

/**
 * Thrown when the external execution provider responds with HTTP 429 Too Many Requests.
 * Carries a bounded Retry-After delay (in seconds) when supplied by the provider.
 */
public class ExecutionRateLimitedException extends ExecutionUnavailableException {

	private final long retryAfterSeconds;

	public ExecutionRateLimitedException(String message, long retryAfterSeconds) {
		super(message);
		this.retryAfterSeconds = Math.max(0L, retryAfterSeconds);
	}

	public long getRetryAfterSeconds() {
		return retryAfterSeconds;
	}
}
