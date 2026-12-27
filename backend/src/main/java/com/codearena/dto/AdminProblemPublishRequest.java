package com.codearena.dto;

import jakarta.validation.constraints.NotNull;

/**
 * Payload for publishing or unpublishing a coding problem.
 */
public record AdminProblemPublishRequest(
		@NotNull(message = "Published flag is required.")
		Boolean published
) {
}
