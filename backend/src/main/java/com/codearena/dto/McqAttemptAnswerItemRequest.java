package com.codearena.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Individual question answer submitted as part of an MCQ quiz attempt.
 */
public record McqAttemptAnswerItemRequest(
		@NotNull(message = "Question ID is required.")
		Long questionId,

		@NotBlank(message = "Selected option is required.")
		String selectedOption
) {
}
