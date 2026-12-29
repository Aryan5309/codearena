package com.codearena.dto;

import com.codearena.entity.SubmissionJobStatus;
import com.codearena.entity.SubmissionVerdict;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Ownership-scoped status payload returned for queued, running, completed, or unavailable
 * submission jobs. Never exposes hidden test inputs or expected outputs.
 */
public record SubmissionJobResponse(
		Long jobId,
		Long submissionId,
		String problemSlug,
		String language,
		SubmissionJobStatus status,
		SubmissionVerdict verdict,
		Integer passedCount,
		Integer totalCount,
		Integer failedTestCaseOrder,
		Integer executionTimeMs,
		Integer memoryUsedKb,
		int xpAwarded,
		boolean newlySolved,
		String compileOutput,
		String runtimeError,
		String errorMessage,
		Long queuePosition,
		int attemptCount,
		int maxAttempts,
		Instant nextAttemptAt,
		Instant createdAt,
		Instant startedAt,
		Instant completedAt,
		Integer originalXp,
		Integer hintsUsed,
		BigDecimal xpMultiplier,
		String rewardPolicyVersion
) {
	public SubmissionJobResponse(
			Long jobId,
			Long submissionId,
			String problemSlug,
			String language,
			SubmissionJobStatus status,
			SubmissionVerdict verdict,
			Integer passedCount,
			Integer totalCount,
			Integer failedTestCaseOrder,
			Integer executionTimeMs,
			Integer memoryUsedKb,
			int xpAwarded,
			boolean newlySolved,
			String compileOutput,
			String runtimeError,
			String errorMessage,
			Long queuePosition,
			int attemptCount,
			int maxAttempts,
			Instant nextAttemptAt,
			Instant createdAt,
			Instant startedAt,
			Instant completedAt
	) {
		this(
				jobId, submissionId, problemSlug, language, status, verdict,
				passedCount, totalCount, failedTestCaseOrder, executionTimeMs, memoryUsedKb,
				xpAwarded, newlySolved, compileOutput, runtimeError, errorMessage,
				queuePosition, attemptCount, maxAttempts, nextAttemptAt,
				createdAt, startedAt, completedAt,
				null, null, null, null
		);
	}
}
