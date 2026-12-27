package com.codearena.dto;

import com.codearena.entity.McqOption;

/**
 * Per-question result returned ONLY after an MCQ quiz attempt has been submitted.
 */
public record McqAttemptQuestionResultResponse(
		Long questionId,
		String questionText,
		String optionA,
		String optionB,
		String optionC,
		String optionD,
		McqOption selectedOption,
		boolean correct,
		McqOption correctOption,
		String explanation
) {
}
