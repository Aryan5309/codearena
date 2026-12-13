package com.codearena.repository;

/**
 * Minimal projection for leaderboard queries, deliberately omitting emails and password hashes.
 */
public record LeaderboardUserProjection(
		Long id,
		String username,
		String fullName,
		Integer totalXp
) {
}
