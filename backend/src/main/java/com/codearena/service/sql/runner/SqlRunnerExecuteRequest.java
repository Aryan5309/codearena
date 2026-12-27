package com.codearena.service.sql.runner;

import com.codearena.entity.SqlChallengeMode;
import java.util.List;
import java.util.Objects;

/**
 * Internal request sent exclusively from {@code codearena-backend} to the isolated {@code sql-runner}.
 * SECURITY: Contains NO platform DB credentials, NO runner auth tokens (sent via header), and
 * must NEVER be constructed directly from untrusted browser schema/test-case fields.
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
	public static final int DEFAULT_MAX_OUTPUT_BYTES = 262_144;
	public static final int MAX_OUTPUT_BYTES = 262_144;
	public static final int MAX_TEST_CASES = 20;

	public SqlRunnerExecuteRequest {
		validateRequiredText(correlationId, "correlationId", MAX_CORRELATION_ID_LENGTH);
		validateRequiredText(challengeSlug, "challengeSlug", MAX_SLUG_LENGTH);
		Objects.requireNonNull(mode, "mode must not be null.");
		validateRequiredText(query, "query", MAX_QUERY_LENGTH);
		validateRequiredText(schemaSql, "schemaSql", MAX_SCHEMA_SQL_LENGTH);

		if (maxExecutionMs < MIN_EXECUTION_MS || maxExecutionMs > MAX_EXECUTION_MS) {
			throw new IllegalArgumentException(
					"maxExecutionMs must be between " + MIN_EXECUTION_MS + " and " + MAX_EXECUTION_MS + "."
			);
		}
		if (maxRows < MIN_ROWS || maxRows > MAX_ROWS) {
			throw new IllegalArgumentException(
					"maxRows must be between " + MIN_ROWS + " and " + MAX_ROWS + "."
			);
		}
		if (maxOutputBytes < MIN_OUTPUT_BYTES || maxOutputBytes > MAX_OUTPUT_BYTES) {
			throw new IllegalArgumentException(
					"maxOutputBytes must be between " + MIN_OUTPUT_BYTES + " and " + MAX_OUTPUT_BYTES + "."
			);
		}
		if (testCases == null || testCases.isEmpty()) {
			throw new IllegalArgumentException("At least one test case payload is required.");
		}
		if (testCases.size() > MAX_TEST_CASES) {
			throw new IllegalArgumentException("testCases must not exceed " + MAX_TEST_CASES + " entries.");
		}
		for (SqlRunnerTestCasePayload tc : testCases) {
			if (tc == null) {
				throw new IllegalArgumentException("testCases must not contain null entries.");
			}
		}
		testCases = List.copyOf(testCases);
	}

	private static void validateRequiredText(String value, String field, int maxLength) {
		if (value == null || value.isBlank()) {
			throw new IllegalArgumentException(field + " must not be blank.");
		}
		if (value.length() > maxLength) {
			throw new IllegalArgumentException(field + " exceeds maximum length of " + maxLength + ".");
		}
	}
}
