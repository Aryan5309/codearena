package com.codearena.dto;

import com.codearena.entity.SubmissionVerdict;
import java.time.Instant;

/**
 * Administrative submission detail including submitted source code (excludes hidden test cases).
 */
public record AdminSubmissionDetailResponse(
		Long id,
		Long userId,
		String username,
		String fullName,
		Long problemId,
		String problemSlug,
		String problemTitle,
		String subjectName,
		String language,
		SubmissionVerdict verdict,
		Integer executionTimeMs,
		Integer memoryUsedKb,
		Integer xpAwarded,
		String sourceCode,
		Instant createdAt
) {
}
