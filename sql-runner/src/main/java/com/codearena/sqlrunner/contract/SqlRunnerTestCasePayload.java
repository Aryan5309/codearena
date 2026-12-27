package com.codearena.sqlrunner.contract;

public record SqlRunnerTestCasePayload(
		Long testCaseId,
		int orderIndex,
		String seedSql,
		String verificationQuery
) {
	public static final int MAX_SEED_SQL_LENGTH = 65_535;
	public static final int MAX_VERIFICATION_QUERY_LENGTH = 8_000;

	public SqlRunnerTestCasePayload {
		if (testCaseId == null || testCaseId <= 0) {
			throw new IllegalArgumentException("testCaseId must be a positive number.");
		}
		if (orderIndex < 0) {
			throw new IllegalArgumentException("orderIndex must be zero or positive.");
		}
		if (seedSql == null || seedSql.isBlank() || seedSql.length() > MAX_SEED_SQL_LENGTH) {
			throw new IllegalArgumentException("seedSql is required and must not exceed 65,535 characters.");
		}
		if (verificationQuery != null && verificationQuery.length() > MAX_VERIFICATION_QUERY_LENGTH) {
			throw new IllegalArgumentException("verificationQuery must not exceed 8,000 characters.");
		}
	}
}
