package com.codearena.dto;

import com.codearena.entity.SubmissionVerdict;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Student-facing response for Submit Solution.
 * Never exposes hidden test inputs, expected outputs, or hidden stdout.
 */
public record SubmissionResultResponse(
		Long submissionId,
		String problemSlug,
		String language,
		SubmissionVerdict verdict,
		int passedCount,
		int totalCount,
		Integer failedTestCaseOrder,
		Integer executionTimeMs,
		Integer memoryUsedKb,
		int xpAwarded,
		boolean newlySolved,
		String compileError,
		String runtimeError,
		Instant submittedAt,
		Integer originalXp,
		Integer hintsUsed,
		BigDecimal xpMultiplier,
		String rewardPolicyVersion
) {
	public SubmissionResultResponse(
			Long submissionId,
			String problemSlug,
			String language,
			SubmissionVerdict verdict,
			int passedCount,
			int totalCount,
			Integer failedTestCaseOrder,
			Integer executionTimeMs,
			Integer memoryUsedKb,
			int xpAwarded,
			boolean newlySolved,
			String compileError,
			String runtimeError,
			Instant submittedAt
	) {
		this(
				submissionId,
				problemSlug,
				language,
				verdict,
				passedCount,
				totalCount,
				failedTestCaseOrder,
				executionTimeMs,
				memoryUsedKb,
				xpAwarded,
				newlySolved,
				compileError,
				runtimeError,
				submittedAt,
				null,
				null,
				null,
				null
		);
	}
}
