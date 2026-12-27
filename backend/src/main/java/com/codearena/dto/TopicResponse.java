package com.codearena.dto;

/**
 * Student-facing topic payload returned for published topics in eligible subjects.
 */
public record TopicResponse(
		Long id,
		Long subjectId,
		String subjectSlug,
		String subjectName,
		String slug,
		String name,
		String description,
		Integer displayOrder,
		long codingProblemCount,
		long mcqQuestionCount
) {
}
