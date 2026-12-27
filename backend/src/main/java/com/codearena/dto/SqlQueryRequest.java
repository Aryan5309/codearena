package com.codearena.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Student SQL query request payload (execution disabled until Stage 19.2).
 */
public record SqlQueryRequest(
		@NotBlank(message = "SQL query is required.")
		@Size(max = 16384, message = "SQL query must not exceed 16,384 characters.")
		String query
) {
}
