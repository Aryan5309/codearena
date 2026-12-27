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
		List<SubjectProgressResponse> subjectProgress,
		int codingXp,
		int mcqXp,
		long mcqAttemptedCount,
		long mcqSolvedCount,
		double mcqAccuracyPercent,
		long mcqQuizAttemptCount,
		int sqlXp,
		long sqlSolvedCount,
		long sqlSubmissionCount,
		double sqlAccuracyPercent
) {
	public ProfileStatsResponse(
			int totalXp,
			long solvedCount,
			long totalSubmissions,
			long acceptedSubmissions,
			double accuracyPercent,
			Long rank,
			DifficultyBreakdownResponse difficultyBreakdown,
			List<SubjectProgressResponse> subjectProgress
	) {
		this(
				totalXp, solvedCount, totalSubmissions, acceptedSubmissions,
				accuracyPercent, rank, difficultyBreakdown, subjectProgress,
				totalXp, 0, 0L, 0L, 0.0, 0L,
				0, 0L, 0L, 0.0
		);
	}

	public ProfileStatsResponse(
			int totalXp,
			long solvedCount,
			long totalSubmissions,
			long acceptedSubmissions,
			double accuracyPercent,
			Long rank,
			DifficultyBreakdownResponse difficultyBreakdown,
			List<SubjectProgressResponse> subjectProgress,
			int codingXp,
			int mcqXp,
			long mcqAttemptedCount,
			long mcqSolvedCount,
			double mcqAccuracyPercent,
			long mcqQuizAttemptCount
	) {
		this(
				totalXp, solvedCount, totalSubmissions, acceptedSubmissions,
				accuracyPercent, rank, difficultyBreakdown, subjectProgress,
				codingXp, mcqXp, mcqAttemptedCount, mcqSolvedCount, mcqAccuracyPercent, mcqQuizAttemptCount,
				0, 0L, 0L, 0.0
		);
	}
}
