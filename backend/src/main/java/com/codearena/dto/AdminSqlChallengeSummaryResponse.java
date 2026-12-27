package com.codearena.dto;

import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallengeMode;
import java.time.Instant;

/**
 * Admin summary payload for listing and filtering SQL challenges.
 */
public record AdminSqlChallengeSummaryResponse(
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
		Integer xpReward,
		Integer displayOrder,
		boolean published,
		long totalTestCases,
		long sampleTestCases,
		Instant createdAt,
		Instant updatedAt
) {
}
