package com.codearena.service.sql.runner;

/**
 * Minimal internal health payload for the isolated SQL runner service.
 * Exposes zero credentials, hostnames, database names, or version internals.
 */
public record SqlRunnerHealthResponse(
		String status,
		int availableSlots,
		int maxConcurrency
) {
	public SqlRunnerHealthResponse {
		if (status == null || status.isBlank()) {
			throw new IllegalArgumentException("status must not be blank.");
		}
		if (availableSlots < 0 || maxConcurrency < 0) {
			throw new IllegalArgumentException("Concurrency slot counts must be non-negative.");
		}
	}
}
