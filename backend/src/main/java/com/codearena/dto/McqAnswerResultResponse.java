package com.codearena.dto;

import com.codearena.entity.McqOption;
import java.time.Instant;

/**
 * Response returned ONLY after a student submits an answer to an MCQ question.
 */
public record McqAnswerResultResponse(
		Long attemptId,
		Long questionId,
		McqOption selectedOption,
		boolean correct,
		McqOption correctOption,
		String explanation,
		int xpAwarded,
		boolean newlySolved,
		Instant submittedAt
) {
}
