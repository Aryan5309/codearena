package com.codearena.dto;

import java.time.Instant;

/**
 * Administrative view of a Subject including lifecycle flags and problem totals.
 */
public record AdminSubjectResponse(
		Long id,
		String slug,
		String name,
		String category,
		String description,
		Integer displayOrder,
		boolean active,
		boolean comingSoon,
		boolean published,
		long publishedProblemCount,
		long totalProblemCount,
		Instant createdAt,
		Instant updatedAt
) {
}
