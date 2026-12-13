package com.codearena.dto;

/**
 * JWT authentication response returned after successful registration or login.
 */
public record AuthResponse(
		String accessToken,
		String tokenType,
		long expiresInMs,
		UserProfileResponse user
) {
}
