package com.codearena.service.execution;

import com.codearena.entity.SubmissionVerdict;

/**
 * Per-test-case result produced by a {@link CodeExecutionEngine}.
 */
public record TestCaseExecutionResult(
		Long testCaseId,
		int orderIndex,
		boolean sample,
		SubmissionVerdict verdict,
		String actualOutput,
		String stderr,
		Integer executionTimeMs,
		Integer memoryUsedKb
) {
}
