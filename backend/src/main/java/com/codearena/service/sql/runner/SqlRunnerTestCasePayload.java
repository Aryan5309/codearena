package com.codearena.service.sql.runner;

/**
 * Internal server-to-runner test case payload carrying trusted admin seed SQL.
 * SECURITY: Must NEVER be serialized in student-facing API responses or accepted from browsers.
 */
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
		if (seedSql == null || seedSql.isBlank()) {
			throw new IllegalArgumentException("seedSql must not be blank.");
		}
		if (seedSql.length() > MAX_SEED_SQL_LENGTH) {
			throw new IllegalArgumentException("seedSql exceeds maximum allowed length.");
		}
		if (verificationQuery != null && verificationQuery.length() > MAX_VERIFICATION_QUERY_LENGTH) {
			throw new IllegalArgumentException("verificationQuery exceeds maximum allowed length.");
		}
	}
}
