package com.codearena.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Request body for running code against sample cases or submitting a solution.
 * User identity is derived exclusively from the authenticated JWT principal.
 */
public record CodeExecutionRequest(
		@NotBlank(message = "Language is required")
		String language,

		@NotBlank(message = "Source code is required")
		String sourceCode
) {
}
