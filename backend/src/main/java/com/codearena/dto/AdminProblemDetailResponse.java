package com.codearena.dto;

import com.codearena.entity.Difficulty;
import java.time.Instant;
import java.util.List;

/**
 * Full administrative problem representation including all sample and hidden test cases.
 */
public record AdminProblemDetailResponse(
		Long id,
		Long subjectId,
		String subjectSlug,
		String subjectName,
		String slug,
		String title,
		Difficulty difficulty,
		String statement,
		String constraints,
		String inputFormat,
		String outputFormat,
		String sampleInput,
		String sampleOutput,
		String explanation,
		Integer xpReward,
		Integer displayOrder,
		boolean published,
		List<AdminTestCaseDto> testCases,
		Instant createdAt,
		Instant updatedAt,
		Long topicId,
		String topicSlug,
		String topicName
) {
	public AdminProblemDetailResponse(
			Long id,
			Long subjectId,
			String subjectSlug,
			String subjectName,
			String slug,
			String title,
			Difficulty difficulty,
			String statement,
			String constraints,
			String inputFormat,
			String outputFormat,
			String sampleInput,
			String sampleOutput,
			String explanation,
			Integer xpReward,
			Integer displayOrder,
			boolean published,
			List<AdminTestCaseDto> testCases,
			Instant createdAt,
			Instant updatedAt
	) {
		this(
				id, subjectId, subjectSlug, subjectName, slug, title, difficulty,
				statement, constraints, inputFormat, outputFormat, sampleInput,
				sampleOutput, explanation, xpReward, displayOrder, published,
				testCases, createdAt, updatedAt, null, null, null
		);
	}
}
