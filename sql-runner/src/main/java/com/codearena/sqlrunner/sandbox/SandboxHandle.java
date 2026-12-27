package com.codearena.sqlrunner.sandbox;

import java.time.Instant;

/**
 * Opaque handle for an ephemeral isolated sandbox database and its restricted user.
 * Internal IDs ({@code schemaId}, {@code userId}) must NEVER be returned to students.
 */
public record SandboxHandle(
		String executionId,
		String schemaId,
		String userId,
		Instant createdAt
) {
}
