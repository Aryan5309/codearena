package com.codearena.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/auth/forgot-password.
 */
public record ForgotPasswordRequest(
		@NotBlank(message = "Email is required.")
		@Email(message = "Please enter a valid email address.")
		@Size(max = 160, message = "Email must be 160 characters or fewer.")
		String email
) {
}
