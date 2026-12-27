package com.codearena.dto;

import java.time.Instant;

/**
 * Administrative topic payload including publication status, timestamps, and content counts.
 */
public record AdminTopicResponse(
		Long id,
		Long subjectId,
		String subjectSlug,
		String subjectName,
		String slug,
		String name,
		String description,
		Integer displayOrder,
		boolean published,
		long codingProblemCount,
		long mcqQuestionCount,
		Instant createdAt,
		Instant updatedAt
) {
}
