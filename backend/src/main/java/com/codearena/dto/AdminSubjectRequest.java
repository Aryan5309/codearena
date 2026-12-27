package com.codearena.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request payload for creating or updating a subject in the Admin Dashboard.
 */
public record AdminSubjectRequest(
		@NotBlank(message = "Subject slug is required.")
		@Size(min = 1, max = 50, message = "Slug must be between 1 and 50 characters.")
		@Pattern(regexp = "^[a-z0-9-]+$", message = "Slug may contain only lowercase letters, numbers, and hyphens.")
		String slug,

		@NotBlank(message = "Subject name is required.")
		@Size(min = 2, max = 100, message = "Name must be between 2 and 100 characters.")
		String name,

		@NotBlank(message = "Category is required.")
		@Size(min = 2, max = 40, message = "Category must be between 2 and 40 characters.")
		String category,

		@Size(max = 2000, message = "Description must not exceed 2000 characters.")
		String description,

		@Min(value = 0, message = "Display order must be zero or positive.")
		Integer displayOrder,

		Boolean active,
		Boolean comingSoon,
		Boolean published
) {
}
