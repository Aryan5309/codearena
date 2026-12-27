package com.codearena.dto;

import com.codearena.entity.Difficulty;
import java.time.Instant;

/**
 * Paginated administrative summary of a coding problem.
 */
public record AdminProblemSummaryResponse(
		Long id,
		Long subjectId,
		String subjectSlug,
		String subjectName,
		String slug,
		String title,
		Difficulty difficulty,
		Integer xpReward,
		Integer displayOrder,
		boolean published,
		long testCaseCount,
		long sampleTestCaseCount,
		Instant createdAt,
		Instant updatedAt,
		Long topicId,
		String topicSlug,
		String topicName
) {
	public AdminProblemSummaryResponse(
			Long id,
			Long subjectId,
			String subjectSlug,
			String subjectName,
			String slug,
			String title,
			Difficulty difficulty,
			Integer xpReward,
			Integer displayOrder,
			boolean published,
			long testCaseCount,
			long sampleTestCaseCount,
			Instant createdAt,
			Instant updatedAt
	) {
		this(
				id, subjectId, subjectSlug, subjectName, slug, title, difficulty,
				xpReward, displayOrder, published, testCaseCount, sampleTestCaseCount,
				createdAt, updatedAt, null, null, null
		);
	}
}
