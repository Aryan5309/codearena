package com.codearena.exception;

/**
 * Thrown when sandbox code execution is disabled (mock mode) or temporarily unavailable
 * due to external engine failures (HTTP 429, 5xx, timeout, or internal sandbox errors).
 */
public class ExecutionUnavailableException extends RuntimeException {

	public ExecutionUnavailableException(String message) {
		super(message);
	}
}
