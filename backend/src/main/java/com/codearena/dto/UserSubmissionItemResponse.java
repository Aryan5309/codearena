package com.codearena.dto;

import com.codearena.entity.SubmissionVerdict;
import java.time.Instant;

/**
 * Authenticated student's submission summary item across problems.
 */
public record UserSubmissionItemResponse(
		Long id,
		String problemSlug,
		String problemTitle,
		String subjectSlug,
		String subjectName,
		String language,
		SubmissionVerdict verdict,
		Integer executionTimeMs,
		Integer memoryUsedKb,
		Integer xpAwarded,
		Instant createdAt
) {
}
