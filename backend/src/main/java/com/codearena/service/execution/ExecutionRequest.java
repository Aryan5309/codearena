package com.codearena.service.execution;

import java.util.List;

/**
 * Normalized sandbox execution request passed to a {@link CodeExecutionEngine}.
 */
public record ExecutionRequest(
		ExecutionLanguage language,
		String sourceCode,
		List<ExecutionTestCase> testCases,
		int cpuTimeLimitSeconds,
		int wallTimeLimitSeconds,
		int memoryLimitKb
) {
}
