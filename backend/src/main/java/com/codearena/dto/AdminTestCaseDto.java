package com.codearena.dto;

import java.time.Instant;

/**
 * Administrative representation of a test case (includes hidden test case inputs/outputs).
 */
public record AdminTestCaseDto(
		Long id,
		String inputData,
		String expectedOutput,
		boolean sample,
		Integer orderIndex,
		Instant createdAt
) {
}
