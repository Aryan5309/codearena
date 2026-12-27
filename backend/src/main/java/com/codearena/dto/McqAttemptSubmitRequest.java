package com.codearena.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

/**
 * Request body for submitting answers to an existing MCQ quiz attempt.
 */
public record McqAttemptSubmitRequest(
		@NotEmpty(message = "At least one answer is required.")
		@Valid
		List<McqAttemptAnswerItemRequest> answers
) {
}
