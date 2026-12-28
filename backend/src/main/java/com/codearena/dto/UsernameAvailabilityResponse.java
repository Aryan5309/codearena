package com.codearena.dto;

/**
 * Response payload for real-time username availability checks during registration.
 */
public record UsernameAvailabilityResponse(
		String username,
		boolean valid,
		boolean available,
		String message
) {
}
