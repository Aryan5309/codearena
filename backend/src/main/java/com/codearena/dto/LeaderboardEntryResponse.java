package com.codearena.dto;

/**
 * Public-safe student leaderboard standing. Never exposes email, passwordHash, or private submissions.
 */
public record LeaderboardEntryResponse(
		int rank,
		String username,
		String fullName,
		int totalXp,
		long solvedCount
) {
}
