package com.codearena.dto;

import java.util.List;

/**
 * Aggregated profile statistics derived strictly from real database records.
 */
public record ProfileStatsResponse(
		int totalXp,
		long solvedCount,
		long totalSubmissions,
		long acceptedSubmissions,
		double accuracyPercent,
		Long rank,
		DifficultyBreakdownResponse difficultyBreakdown,
		List<SubjectProgressResponse> subjectProgress
) {
}
