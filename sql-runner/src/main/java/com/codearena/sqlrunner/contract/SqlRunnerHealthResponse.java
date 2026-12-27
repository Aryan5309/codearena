package com.codearena.sqlrunner.contract;

public record SqlRunnerHealthResponse(
		String status,
		int availableSlots,
		int maxConcurrency
) {
}
