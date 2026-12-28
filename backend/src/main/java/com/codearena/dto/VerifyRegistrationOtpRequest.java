package com.codearena.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request payload for completing a pending student registration with an email OTP.
 */
public record VerifyRegistrationOtpRequest(
		@NotBlank(message = "Email is required")
		@Email(message = "Please provide a valid email address")
		@Size(max = 150, message = "Email must not exceed 150 characters")
		String email,

		@NotBlank(message = "Verification code is required")
		@Pattern(regexp = "^\\d{6}$", message = "Verification code must be a 6-digit number")
		String otp
) {
}
