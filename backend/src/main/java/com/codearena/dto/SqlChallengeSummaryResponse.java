package com.codearena.dto;

import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallengeMode;

/**
 * Student-facing summary of a published SQL challenge.
 * Never exposes DDL internals, datasets, expected hidden outputs, or explanations.
 */
public record SqlChallengeSummaryResponse(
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
		Integer xpReward,
		Integer displayOrder,
		boolean solved
) {
}
