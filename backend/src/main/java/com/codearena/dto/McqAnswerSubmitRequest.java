package com.codearena.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Request body for submitting a single MCQ answer. Only the chosen option is accepted;
 * XP and correctness are always computed server-side.
 */
public record McqAnswerSubmitRequest(
		@NotBlank(message = "Selected option is required.")
		String selectedOption
) {
}
