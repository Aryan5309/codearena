package com.codearena.dto;

/**
 * Sanitized ROLE_ADMIN validation result returned by {@code POST /api/admin/sql/challenges/{id}/validate}.
 * Never awards XP, never creates student solves, and never leaks internal runner credentials.
 */
public record AdminSqlValidationResponse(
		boolean valid,
		String verdict,
		int passedCount,
		int totalCount,
		Integer failedCaseOrder,
		long executionTimeMs,
		String message
) {
}
