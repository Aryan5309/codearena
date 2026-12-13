package com.codearena.dto;

import com.codearena.entity.SubmissionVerdict;
import java.time.Instant;

/**
 * Student-facing summary item for past submissions on a problem.
 */
public record SubmissionHistoryResponse(
		Long id,
		String problemSlug,
		String language,
		SubmissionVerdict verdict,
		Integer executionTimeMs,
		Integer memoryUsedKb,
		Integer xpAwarded,
		Instant createdAt
) {
}
