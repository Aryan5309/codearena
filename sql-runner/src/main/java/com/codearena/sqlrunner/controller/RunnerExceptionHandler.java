package com.codearena.sqlrunner.controller;

import com.codearena.sqlrunner.sandbox.SandboxUnavailableException;
import com.codearena.sqlrunner.service.RunnerCapacityExhaustedException;
import com.codearena.sqlrunner.service.SqlErrorSanitizer;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class RunnerExceptionHandler {

	@ExceptionHandler(SandboxUnavailableException.class)
	public ResponseEntity<Map<String, Object>> handleUnavailable(SandboxUnavailableException ex) {
		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(Map.of(
						"status", "UNAVAILABLE",
						"errorCode", "SANDBOX_UNAVAILABLE",
						"message", "Isolated MySQL sandbox is not available."
				));
	}

	@ExceptionHandler(RunnerCapacityExhaustedException.class)
	public ResponseEntity<Map<String, Object>> handleCapacity(RunnerCapacityExhaustedException ex) {
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
				.header(HttpHeaders.RETRY_AFTER, "2")
				.body(Map.of(
						"status", "UNAVAILABLE",
						"errorCode", "CAPACITY_EXHAUSTED",
						"message", "SQL runner is temporarily at capacity. Please retry shortly."
				));
	}

	@ExceptionHandler(IllegalArgumentException.class)
	public ResponseEntity<Map<String, Object>> handleBadRequest(IllegalArgumentException ex) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST)
				.body(Map.of(
						"status", "SQL_ERROR",
						"errorCode", "INVALID_REQUEST",
						"message", SqlErrorSanitizer.sanitize(ex.getMessage(), "Invalid runner request.")
				));
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	public ResponseEntity<Map<String, Object>> handleUnreadable(HttpMessageNotReadableException ex) {
		Throwable cause = ex.getMostSpecificCause();
		String message = (cause instanceof IllegalArgumentException iae)
				? SqlErrorSanitizer.sanitize(iae.getMessage(), "Invalid runner request payload.")
				: "Malformed or invalid JSON request body.";
		return ResponseEntity.status(HttpStatus.BAD_REQUEST)
				.body(Map.of(
						"status", "SQL_ERROR",
						"errorCode", "INVALID_REQUEST",
						"message", message
				));
	}
}
