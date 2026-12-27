package com.codearena.dto;

import com.codearena.entity.SubmissionVerdict;
import java.time.Instant;

/**
 * Paginated administrative summary row for a student submission (excludes hidden test cases).
 */
public record AdminSubmissionSummaryResponse(
		Long id,
		Long userId,
		String username,
		String fullName,
		Long problemId,
		String problemSlug,
		String problemTitle,
		Long subjectId,
		String subjectName,
		String language,
		SubmissionVerdict verdict,
		Integer executionTimeMs,
		Integer memoryUsedKb,
		Integer xpAwarded,
		Instant createdAt
) {
}
