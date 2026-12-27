package com.codearena.dto;

import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallengeMode;
import java.util.List;

/**
 * Student-facing detail of a published SQL challenge.
 * Never exposes hidden test cases, trusted seed SQL, verification queries, or reference solutions.
 */
public record SqlChallengeDetailResponse(
		Long id,
		String slug,
		String title,
		Long subjectId,
		String subjectSlug,
		String subjectName,
		Long topicId,
		String topicSlug,
		String topicName,
		Difficulty difficulty,
		SqlChallengeMode challengeMode,
		String statement,
		String schemaSummaryJson,
		String starterQuery,
		boolean orderSensitive,
		boolean caseSensitiveColumns,
		Integer maxExecutionMs,
		Integer maxRows,
		Integer xpReward,
		boolean solved,
		List<SqlSampleTestCaseResponse> sampleTestCases
) {
}
