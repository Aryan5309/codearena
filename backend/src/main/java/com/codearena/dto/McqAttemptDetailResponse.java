package com.codearena.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Ownership-scoped MCQ attempt detail.
 * SECURITY: {@code results} (with {@code correctOption}/{@code explanation}) is populated ONLY
 * when {@code submitted} is {@code true}. Unsubmitted attempts return only {@code questions}.
 */
public record McqAttemptDetailResponse(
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
		boolean submitted,
		List<McqQuestionPublicResponse> questions,
		List<McqAttemptQuestionResultResponse> results
) {
}
