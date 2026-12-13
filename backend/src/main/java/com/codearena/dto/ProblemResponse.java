package com.codearena.dto;

import com.codearena.entity.Difficulty;

/**
 * Summary representation of a published problem for subject problem-list APIs.
 */
public record ProblemResponse(
		Long id,
		String slug,
		String title,
		Difficulty difficulty,
		Integer xpReward,
		String subjectSlug,
		String subjectName
) {
}
