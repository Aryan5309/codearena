package com.codearena.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Administrative request to create or update a topic under a subject.
 */
public record AdminTopicRequest(
		@NotBlank(message = "Topic name is required.")
		@Size(min = 2, max = 120, message = "Topic name must be between 2 and 120 characters.")
		String name,

		@NotBlank(message = "Topic slug is required.")
		@Size(min = 2, max = 120, message = "Slug must be between 2 and 120 characters.")
		@Pattern(regexp = "^[a-z0-9-]+$", message = "Slug may contain only lowercase letters, numbers, and hyphens.")
		String slug,

		String description,

		@Min(value = 0, message = "Display order must be zero or positive.")
		Integer displayOrder,

		Boolean published
) {
}
