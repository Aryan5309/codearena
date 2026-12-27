package com.codearena.dto;

import com.codearena.entity.SqlSubmissionVerdict;
import java.time.Instant;

/**
 * Student-owned SQL submission history record.
 */
public record SqlSubmissionHistoryResponse(
		Long id,
		String challengeSlug,
		String queryText,
		SqlSubmissionVerdict verdict,
		Integer passedCount,
		Integer totalCount,
		Integer failedCaseOrder,
		Integer executionTimeMs,
		String errorMessage,
		Integer xpAwarded,
		Instant createdAt
) {
}
