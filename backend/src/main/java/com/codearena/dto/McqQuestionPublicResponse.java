package com.codearena.dto;

import com.codearena.entity.Difficulty;

/**
 * Student-facing MCQ question payload for unanswered questions.
 * SECURITY: Never includes {@code correctOption} or {@code explanation}.
 */
public record McqQuestionPublicResponse(
		Long id,
		Long subjectId,
		String subjectSlug,
		String subjectName,
		Long topicId,
		String topicSlug,
		String topicName,
		Difficulty difficulty,
		String questionText,
		String optionA,
		String optionB,
		String optionC,
		String optionD,
		Integer xpReward,
		Integer displayOrder,
		boolean solved
) {
}
