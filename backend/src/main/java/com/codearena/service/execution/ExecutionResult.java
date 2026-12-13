package com.codearena.service.execution;

import com.codearena.entity.SubmissionVerdict;
import java.util.List;

/**
 * Aggregated execution result across one or more test cases.
 */
public record ExecutionResult(
		SubmissionVerdict overallVerdict,
		Integer executionTimeMs,
		Integer memoryUsedKb,
		String compileOutput,
		String runtimeError,
		List<TestCaseExecutionResult> testCaseResults
) {
}
