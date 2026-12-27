package com.codearena.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Request to start a multi-question MCQ attempt using selected published questions.
 */
public record McqAttemptCreateRequest(
		@NotBlank(message = "Subject slug is required.")
		String subjectSlug,

		String topicSlug,

		@NotEmpty(message = "At least one question ID is required.")
		@Size(max = 50, message = "An attempt may contain at most 50 questions.")
		List<@NotNull(message = "Question IDs must not contain null values.") Long> questionIds
) {
}
