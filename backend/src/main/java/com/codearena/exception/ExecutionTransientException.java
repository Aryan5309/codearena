package com.codearena.exception;

/**
 * Thrown for transient external sandbox failures (HTTP 5xx, timeouts, network errors, queue
 * timeouts) that may be safely retried with bounded exponential backoff.
 */
public class ExecutionTransientException extends ExecutionUnavailableException {

	public ExecutionTransientException(String message) {
		super(message);
	}
}
