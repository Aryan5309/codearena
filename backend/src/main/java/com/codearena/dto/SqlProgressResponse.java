package com.codearena.dto;

/**
 * Student-specific SQL practice progress and XP breakdown.
 */
public record SqlProgressResponse(
		int sqlXp,
		long sqlSolvedCount,
		long sqlSubmissionCount,
		long sqlAcceptedCount,
		double sqlAccuracyPercent
) {
}
