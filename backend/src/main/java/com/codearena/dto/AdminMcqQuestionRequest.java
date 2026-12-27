package com.codearena.dto;

import com.codearena.entity.Difficulty;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Administrative request to create or update a four-option MCQ question.
 */
public record AdminMcqQuestionRequest(
		@NotNull(message = "Subject ID is required.")
		Long subjectId,

		Long topicId,

		@NotNull(message = "Difficulty is required.")
		Difficulty difficulty,

		@NotBlank(message = "Question text is required.")
		String questionText,

		@NotBlank(message = "Option A is required.")
		String optionA,

		@NotBlank(message = "Option B is required.")
		String optionB,

		@NotBlank(message = "Option C is required.")
		String optionC,

		@NotBlank(message = "Option D is required.")
		String optionD,

		@NotBlank(message = "Correct option is required.")
		String correctOption,

		String explanation,

		@NotNull(message = "XP reward is required.")
		@Min(value = 1, message = "XP reward must be at least 1.")
		@Max(value = 500, message = "XP reward must not exceed 500.")
		Integer xpReward,

		@Min(value = 0, message = "Display order must be zero or positive.")
		Integer displayOrder,

		Boolean published
) {
}
