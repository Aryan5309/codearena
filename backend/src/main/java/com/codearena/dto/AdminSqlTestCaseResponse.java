package com.codearena.dto;

import java.time.Instant;

/**
 * ROLE_ADMIN representation of a SQL challenge test case (sample or hidden).
 */
public record AdminSqlTestCaseResponse(
		Long id,
		Long challengeId,
		String name,
		String seedSql,
		String verificationQuery,
		String expectedResultJson,
		boolean sample,
		Integer orderIndex,
		Instant createdAt
) {
}
