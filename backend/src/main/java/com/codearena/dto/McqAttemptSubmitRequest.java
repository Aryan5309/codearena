package com.codearena.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Request body for submitting answers to an existing MCQ quiz attempt.
 */
public record McqAttemptSubmitRequest(
		@NotEmpty(message = "At least one answer is required.")
		@Size(max = 50, message = "A single quiz attempt submission cannot exceed 50 answers.")
		@Valid
		List<McqAttemptAnswerItemRequest> answers
) {
}
