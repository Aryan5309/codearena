package com.codearena.dto;

/**
 * Public-safe student leaderboard standing. Never exposes email, passwordHash, or private submissions.
 */
public record LeaderboardEntryResponse(
		int rank,
		String username,
		String fullName,
		int totalXp,
		long solvedCount,
		long submissionCount,
		double acceptanceRate,
		String avatarUrl,
		String specialization,
		boolean demo
) {
	public LeaderboardEntryResponse(
			int rank,
			String username,
			String fullName,
			int totalXp,
			long solvedCount
	) {
		this(rank, username, fullName, totalXp, solvedCount, 0L, 0.0, null, null, false);
	}
}
