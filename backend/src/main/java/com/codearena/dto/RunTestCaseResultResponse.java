package com.codearena.dto;

import com.codearena.entity.SubmissionVerdict;

/**
 * Execution output for a single visible sample test case returned by Run Code.
 */
public record RunTestCaseResultResponse(
		Long testCaseId,
		Integer orderIndex,
		String inputData,
		String expectedOutput,
		String actualOutput,
		SubmissionVerdict verdict,
		String stderr,
		Integer executionTimeMs,
		Integer memoryUsedKb
) {
}
