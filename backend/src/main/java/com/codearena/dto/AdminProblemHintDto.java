package com.codearena.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Administrative DTO for creating, updating, and previewing a problem's progressive hint.
 */
public record AdminProblemHintDto(
		Long id,

		@NotNull(message = "Hint order is required.")
		@Min(value = 1, message = "Hint order must be 1, 2, or 3.")
		@Max(value = 3, message = "Hint order must be 1, 2, or 3.")
		Integer hintOrder,

		String hintType,

		@NotBlank(message = "Hint title is required.")
		@Size(max = 120, message = "Hint title must not exceed 120 characters.")
		String title,

		@NotBlank(message = "Hint content is required.")
		@Size(max = 2000, message = "Hint content must not exceed 2000 characters.")
		String content
) {
}
