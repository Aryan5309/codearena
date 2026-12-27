package com.codearena.dto;

import jakarta.validation.constraints.NotNull;

/**
 * Request body for toggling SQL challenge publication state.
 */
public record AdminSqlPublishRequest(
		@NotNull(message = "published flag is required.")
		Boolean published
) {
}
