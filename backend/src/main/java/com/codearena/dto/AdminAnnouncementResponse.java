package com.codearena.dto;

import com.codearena.entity.AnnouncementAudience;
import com.codearena.entity.AnnouncementStatus;
import com.codearena.entity.AnnouncementType;
import java.time.Instant;

/**
 * Administrative representation of a platform announcement.
 */
public record AdminAnnouncementResponse(
		Long id,
		String title,
		String message,
		AnnouncementType type,
		AnnouncementAudience audience,
		String targetSubjectSlug,
		AnnouncementStatus status,
		String createdByUsername,
		Instant createdAt,
		Instant publishedAt,
		Instant updatedAt
) {
}
