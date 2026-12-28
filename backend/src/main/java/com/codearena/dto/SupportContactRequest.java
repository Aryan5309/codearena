package com.codearena.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request payload for public Contact Support submissions.
 * Includes an optional honeypot field ({@code website}) to deter automated spam.
 */
public record SupportContactRequest(
		@NotBlank(message = "Name is required.")
		@Size(min = 2, max = 100, message = "Name must be between 2 and 100 characters.")
		String name,

		@NotBlank(message = "Subject is required.")
		@Size(min = 3, max = 150, message = "Subject must be between 3 and 150 characters.")
		String subject,

		@NotBlank(message = "Message is required.")
		@Size(min = 10, max = 4000, message = "Message must be between 10 and 4000 characters.")
		String message,

		@Size(max = 200)
		String website
) {
}
