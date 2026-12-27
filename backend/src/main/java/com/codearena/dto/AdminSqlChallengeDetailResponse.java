package com.codearena.dto;

import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallengeMode;
import java.time.Instant;
import java.util.List;

/**
 * Full ROLE_ADMIN SQL challenge management payload including trusted DDL and all test cases.
 */
public record AdminSqlChallengeDetailResponse(
		Long id,
		Long subjectId,
		String subjectSlug,
		String subjectName,
		Long topicId,
		String topicSlug,
		String topicName,
		String slug,
		String title,
		Difficulty difficulty,
		SqlChallengeMode challengeMode,
		String statement,
		String schemaSql,
		String schemaSummaryJson,
		String starterQuery,
		String explanation,
		boolean orderSensitive,
		boolean caseSensitiveColumns,
		Integer maxExecutionMs,
		Integer maxRows,
		Integer xpReward,
		Integer displayOrder,
		boolean published,
		Instant createdAt,
		Instant updatedAt,
		List<AdminSqlTestCaseResponse> testCases
) {
}
