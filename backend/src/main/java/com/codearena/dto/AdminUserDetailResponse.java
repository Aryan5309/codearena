package com.codearena.dto;

import com.codearena.entity.UserRole;
import java.time.Instant;
import java.util.List;

/**
 * Safe administrative user detail view (never includes password hashes or JWT tokens).
 */
public record AdminUserDetailResponse(
		Long id,
		String fullName,
		String username,
		String email,
		UserRole role,
		boolean active,
		int totalXp,
		long totalSubmissions,
		long acceptedSubmissions,
		long solvedCount,
		Integer leaderboardRank,
		DifficultyBreakdownResponse difficultyBreakdown,
		List<UserSubmissionItemResponse> recentSubmissions,
		Instant createdAt
) {
}
