package com.codearena.service.sql.runner;

import java.util.List;
import java.util.Objects;

/**
 * Top-level execution response returned by the isolated SQL runner.
 * Never carries internal credentials, hostnames, sandbox schema IDs, or raw driver stack traces.
 */
public record SqlRunnerExecuteResponse(
		String correlationId,
		SqlRunnerExecutionStatus status,
		List<SqlRunnerTestCaseResult> results,
		long totalExecutionTimeMs,
		boolean truncated,
		String errorCode,
		String errorMessage
) {
	public SqlRunnerExecuteResponse {
		if (correlationId == null || correlationId.isBlank()) {
			throw new IllegalArgumentException("correlationId must not be blank.");
		}
		Objects.requireNonNull(status, "status must not be null.");
		if (totalExecutionTimeMs < 0) {
			throw new IllegalArgumentException("totalExecutionTimeMs must be non-negative.");
		}
		results = results == null ? List.of() : List.copyOf(results);
	}
}
