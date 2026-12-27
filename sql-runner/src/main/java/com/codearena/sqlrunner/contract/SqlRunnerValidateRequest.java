package com.codearena.sqlrunner.contract;

import java.util.List;
import java.util.Objects;

public record SqlRunnerValidateRequest(
		String correlationId,
		String challengeSlug,
		SqlChallengeMode mode,
		String schemaSql,
		String referenceQuery,
		int maxExecutionMs,
		int maxRows,
		List<SqlRunnerTestCasePayload> testCases
) {
	public SqlRunnerValidateRequest {
		if (correlationId == null || correlationId.isBlank()
				|| correlationId.length() > SqlRunnerExecuteRequest.MAX_CORRELATION_ID_LENGTH) {
			throw new IllegalArgumentException("correlationId is required and must not exceed 64 characters.");
		}
		if (challengeSlug == null || challengeSlug.isBlank()
				|| challengeSlug.length() > SqlRunnerExecuteRequest.MAX_SLUG_LENGTH) {
			throw new IllegalArgumentException("challengeSlug is required and must not exceed 120 characters.");
		}
		Objects.requireNonNull(mode, "mode must not be null.");
		if (schemaSql == null || schemaSql.isBlank()
				|| schemaSql.length() > SqlRunnerExecuteRequest.MAX_SCHEMA_SQL_LENGTH) {
			throw new IllegalArgumentException("schemaSql is required and within size limit.");
		}
		if (referenceQuery == null || referenceQuery.isBlank()
				|| referenceQuery.length() > SqlRunnerExecuteRequest.MAX_QUERY_LENGTH) {
			throw new IllegalArgumentException("referenceQuery is required and within size limit.");
		}
		if (maxExecutionMs < SqlRunnerExecuteRequest.MIN_EXECUTION_MS
				|| maxExecutionMs > SqlRunnerExecuteRequest.MAX_EXECUTION_MS) {
			throw new IllegalArgumentException("maxExecutionMs must be between 100 and 2000.");
		}
		if (maxRows < SqlRunnerExecuteRequest.MIN_ROWS || maxRows > SqlRunnerExecuteRequest.MAX_ROWS) {
			throw new IllegalArgumentException("maxRows must be between 1 and 500.");
		}
		if (testCases == null || testCases.isEmpty() || testCases.size() > SqlRunnerExecuteRequest.MAX_TEST_CASES) {
			throw new IllegalArgumentException("testCases must contain between 1 and 20 entries.");
		}
		for (SqlRunnerTestCasePayload tc : testCases) {
			if (tc == null) {
				throw new IllegalArgumentException("testCases must not contain null entries.");
			}
		}
		testCases = List.copyOf(testCases);
	}
}
