package com.codearena.dto;

/**
 * Public read-only representation of a visible sample test case (is_sample = TRUE).
 */
public record SampleTestCaseResponse(
		Long id,
		String inputData,
		String expectedOutput,
		Integer orderIndex
) {
}
