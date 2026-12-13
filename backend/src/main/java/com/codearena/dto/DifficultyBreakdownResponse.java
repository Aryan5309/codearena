package com.codearena.dto;

/**
 * Distinct solved problem counts grouped by difficulty level.
 */
public record DifficultyBreakdownResponse(
		long easy,
		long medium,
		long hard
) {
}
