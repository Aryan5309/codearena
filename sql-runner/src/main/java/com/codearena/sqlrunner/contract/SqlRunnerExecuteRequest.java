package com.codearena.sqlrunner.contract;

import java.util.List;
import java.util.Objects;

/**
 * Approved Stage 19.2A.1 runner execution request contract (hard limits enforced here AND server-side).
 */
public record SqlRunnerExecuteRequest(
		String correlationId,
		String challengeSlug,
		SqlChallengeMode mode,
		String query,
		String schemaSql,
		int maxExecutionMs,
		int maxRows,
		int maxOutputBytes,
		List<SqlRunnerTestCasePayload> testCases
) {
	public static final int MAX_CORRELATION_ID_LENGTH = 64;
	public static final int MAX_SLUG_LENGTH = 120;
	public static final int MAX_QUERY_LENGTH = 16_384;
	public static final int MAX_SCHEMA_SQL_LENGTH = 65_535;
	public static final int MIN_EXECUTION_MS = 100;
	public static final int MAX_EXECUTION_MS = 2_000;
	public static final int MIN_ROWS = 1;
	public static final int MAX_ROWS = 500;
	public static final int MIN_OUTPUT_BYTES = 1_024;
	public static final int MAX_OUTPUT_BYTES = 262_144;
	public static final int MAX_TEST_CASES = 20;

	public SqlRunnerExecuteRequest {
		validateText(correlationId, "correlationId", MAX_CORRELATION_ID_LENGTH);
		validateText(challengeSlug, "challengeSlug", MAX_SLUG_LENGTH);
		Objects.requireNonNull(mode, "mode must not be null.");
		validateText(query, "query", MAX_QUERY_LENGTH);
		validateText(schemaSql, "schemaSql", MAX_SCHEMA_SQL_LENGTH);

		if (maxExecutionMs < MIN_EXECUTION_MS || maxExecutionMs > MAX_EXECUTION_MS) {
			throw new IllegalArgumentException("maxExecutionMs must be between 100 and 2000.");
		}
		if (maxRows < MIN_ROWS || maxRows > MAX_ROWS) {
			throw new IllegalArgumentException("maxRows must be between 1 and 500.");
		}
		if (maxOutputBytes < MIN_OUTPUT_BYTES || maxOutputBytes > MAX_OUTPUT_BYTES) {
			throw new IllegalArgumentException("maxOutputBytes must be between 1024 and 262144.");
		}
		if (testCases == null || testCases.isEmpty() || testCases.size() > MAX_TEST_CASES) {
			throw new IllegalArgumentException("testCases must contain between 1 and 20 entries.");
		}
		for (SqlRunnerTestCasePayload tc : testCases) {
			if (tc == null) {
				throw new IllegalArgumentException("testCases must not contain null entries.");
			}
		}
		testCases = List.copyOf(testCases);
	}

	private static void validateText(String value, String field, int maxLength) {
		if (value == null || value.isBlank()) {
			throw new IllegalArgumentException(field + " must not be blank.");
		}
		if (value.length() > maxLength) {
			throw new IllegalArgumentException(field + " exceeds maximum length of " + maxLength + ".");
		}
	}
}
