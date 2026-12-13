package com.codearena.dto;

/**
 * Public read-only representation of an active CodeArena subject, including the live count
 * of published problems belonging to it.
 */
public record SubjectResponse(
		Long id,
		String slug,
		String name,
		String category,
		String description,
		Integer displayOrder,
		long publishedProblemCount
) {
	public SubjectResponse(
			Long id,
			String slug,
			String name,
			String category,
			String description,
			Integer displayOrder
	) {
		this(id, slug, name, category, description, displayOrder, 0L);
	}
}
