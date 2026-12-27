package com.codearena.dto;

import java.time.Instant;
import java.util.List;

/**
 * Response returned when creating a new MCQ quiz attempt.
 * SECURITY: Questions omit {@code correctOption} and {@code explanation}.
 */
public record McqAttemptCreatedResponse(
		Long attemptId,
		String subjectSlug,
		String subjectName,
		String topicSlug,
		String topicName,
		int totalQuestions,
		Instant startedAt,
		List<McqQuestionPublicResponse> questions
) {
}
