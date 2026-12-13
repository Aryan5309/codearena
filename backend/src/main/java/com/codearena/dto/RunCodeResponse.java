package com.codearena.dto;

import com.codearena.entity.SubmissionVerdict;
import java.util.List;

/**
 * Student-facing response for Run Code (sample test cases only; never persisted or XP-awarding).
 */
public record RunCodeResponse(
		String problemSlug,
		String language,
		SubmissionVerdict overallVerdict,
		int passedCount,
		int totalCount,
		Integer executionTimeMs,
		Integer memoryUsedKb,
		String compileError,
		List<RunTestCaseResultResponse> sampleResults
) {
}
