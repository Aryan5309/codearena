package com.codearena.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/auth/reset-password.
 */
public record ResetPasswordRequest(
		@NotBlank(message = "Email is required.")
		@Email(message = "Please enter a valid email address.")
		@Size(max = 160, message = "Email must be 160 characters or fewer.")
		String email,

		@NotBlank(message = "Verification code is required.")
		@Pattern(regexp = "^\\d{6}$", message = "Verification code must be exactly 6 digits.")
		String otp,

		@NotBlank(message = "New password is required.")
		@Size(min = 8, max = 72, message = "New password must be between 8 and 72 characters.")
		String newPassword
) {
}
