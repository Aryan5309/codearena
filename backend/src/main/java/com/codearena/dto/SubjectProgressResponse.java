package com.codearena.dto;

/**
 * Per-subject solved vs published problem count for an authenticated student.
 */
public record SubjectProgressResponse(
		String subjectSlug,
		String subjectName,
		long solvedCount,
		long totalProblems
) {
}
