package com.codearena.dto;

import com.codearena.entity.UserRole;
import java.time.Instant;

/**
 * Safe administrative user summary (never includes password hashes or JWT tokens).
 */
public record AdminUserSummaryResponse(
		Long id,
		String fullName,
		String username,
		String email,
		UserRole role,
		boolean active,
		int totalXp,
		long totalSubmissions,
		long solvedCount,
		Integer leaderboardRank,
		Instant createdAt
) {
}
