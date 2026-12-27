package com.codearena.dto;

import com.codearena.entity.AnnouncementAudience;
import com.codearena.entity.AnnouncementType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Request payload for creating or updating an administrative announcement.
 */
public record AdminAnnouncementRequest(
		@NotBlank(message = "Announcement title is required.")
		@Size(min = 2, max = 180, message = "Title must be between 2 and 180 characters.")
		String title,

		@NotBlank(message = "Announcement message is required.")
		@Size(min = 2, max = 4000, message = "Message must be between 2 and 4000 characters.")
		String message,

		@NotNull(message = "Announcement type is required.")
		AnnouncementType type,

		@NotNull(message = "Audience is required.")
		AnnouncementAudience audience,

		@Size(max = 50, message = "Target subject slug must not exceed 50 characters.")
		String targetSubjectSlug,

		Boolean publishImmediately
) {
}
