package com.codearena.dto;

import com.codearena.entity.NotificationType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Request payload for dispatching targeted administrative notifications.
 */
public record AdminSendNotificationRequest(
		@NotBlank(message = "Notification title is required.")
		@Size(min = 2, max = 180, message = "Title must be between 2 and 180 characters.")
		String title,

		@NotBlank(message = "Notification message is required.")
		@Size(min = 2, max = 2000, message = "Message must be between 2 and 2000 characters.")
		String message,

		@NotNull(message = "Notification type is required.")
		NotificationType type,

		@NotBlank(message = "Audience scope is required.")
		String scope, // ALL_USERS | SUBJECT_STUDENTS | INDIVIDUAL_USER

		String subjectSlug,
		Long userId,
		String targetUrl
) {
}
