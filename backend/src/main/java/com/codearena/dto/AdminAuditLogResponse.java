package com.codearena.dto;

import java.time.Instant;

/**
 * Read-only audit log entry surfaced strictly to administrators.
 */
public record AdminAuditLogResponse(
		Long id,
		Long adminUserId,
		String adminUsername,
		String actionType,
		String targetEntity,
		Long targetEntityId,
		String metadataJson,
		Instant createdAt
) {
}
