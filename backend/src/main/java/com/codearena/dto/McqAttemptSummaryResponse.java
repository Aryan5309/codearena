package com.codearena.dto;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Summary row returned in the authenticated student's MCQ attempt history.
 */
public record McqAttemptSummaryResponse(
		Long attemptId,
		String subjectSlug,
		String subjectName,
		String topicSlug,
		String topicName,
		int totalQuestions,
		int correctCount,
		int incorrectCount,
		BigDecimal scorePercent,
		int xpAwarded,
		Instant startedAt,
		Instant submittedAt,
		boolean submitted
) {
}
