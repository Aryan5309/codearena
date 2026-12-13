package com.codearena.dto;

import com.codearena.entity.UserRole;
import java.time.Instant;

/**
 * Public-safe student profile response. Never includes password hashes.
 */
public record UserProfileResponse(
		Long id,
		String fullName,
		String username,
		String email,
		UserRole role,
		Integer totalXp,
		Instant createdAt
) {
}
