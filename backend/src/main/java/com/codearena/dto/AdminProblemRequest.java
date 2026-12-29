package com.codearena.dto;

import com.codearena.entity.Difficulty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Administrative request to create or update a coding problem.
 */
public record AdminProblemRequest(
		@NotNull(message = "Subject is required.")
		Long subjectId,

		@NotBlank(message = "Problem slug is required.")
		@Size(min = 2, max = 120, message = "Slug must be between 2 and 120 characters.")
		@Pattern(regexp = "^[a-z0-9-]+$", message = "Slug may contain only lowercase letters, numbers, and hyphens.")
		String slug,

		@NotBlank(message = "Problem title is required.")
		@Size(min = 2, max = 180, message = "Title must be between 2 and 180 characters.")
		String title,

		@NotNull(message = "Difficulty is required.")
		Difficulty difficulty,

		@NotBlank(message = "Problem statement is required.")
		String statement,

		String constraints,
		String inputFormat,
		String outputFormat,
		String sampleInput,
		String sampleOutput,
		String explanation,

		@NotNull(message = "XP reward is required.")
		@Min(value = 1, message = "XP reward must be at least 1.")
		@Max(value = 1000, message = "XP reward must not exceed 1000.")
		Integer xpReward,

		@Min(value = 0, message = "Display order must be zero or positive.")
		Integer displayOrder,

		Boolean published,

		@Valid
		List<AdminTestCaseRequest> testCases,

		Long topicId,

		@Valid
		List<AdminProblemHintDto> hints,

		List<String> sampleExplanations,
		List<String> taskSteps,
		List<String> edgeCases,
		List<String> learningObjectives
) {
	public AdminProblemRequest(
			Long subjectId,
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
			Boolean published,
			List<AdminTestCaseRequest> testCases,
			Long topicId
	) {
		this(
				subjectId, slug, title, difficulty, statement, constraints,
				inputFormat, outputFormat, sampleInput, sampleOutput, explanation,
				xpReward, displayOrder, published, testCases, topicId,
				null, null, null, null, null
		);
	}
	public AdminProblemRequest(
			Long subjectId,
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
			Boolean published,
			List<AdminTestCaseRequest> testCases
	) {
		this(
				subjectId,
				slug,
				title,
				difficulty,
				statement,
				constraints,
				inputFormat,
				outputFormat,
				sampleInput,
				sampleOutput,
				explanation,
				xpReward,
				displayOrder,
				published,
				testCases,
				null
		);
	}
}
