package com.codearena.dto;

import com.codearena.entity.Difficulty;
import com.codearena.entity.McqOption;
import java.time.Instant;

/**
 * Administrative MCQ question payload including answer key, explanation, and publication state.
 * Never returned from student-facing endpoints.
 */
public record AdminMcqQuestionResponse(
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
		McqOption correctOption,
		String explanation,
		Integer xpReward,
		Integer displayOrder,
		boolean published,
		Instant createdAt,
		Instant updatedAt
) {
}
