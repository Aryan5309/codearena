package com.codearena.dto;

import com.codearena.entity.AnnouncementAudience;
import com.codearena.entity.AnnouncementType;
import java.time.Instant;

/**
 * Public-safe representation of a published platform announcement or update.
 */
public record PublicAnnouncementResponse(
		Long id,
		String title,
		String message,
		AnnouncementType type,
		AnnouncementAudience audience,
		String targetSubjectSlug,
		Instant publishedAt
) {
}
