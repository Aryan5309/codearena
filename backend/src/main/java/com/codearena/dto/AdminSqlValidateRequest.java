package com.codearena.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Validated ROLE_ADMIN request body for dry-running a reference SQL solution against a challenge's
 * trusted schema and test cases via the isolated SQL runner.
 */
public record AdminSqlValidateRequest(
		@NotBlank(message = "Reference SQL query is required.")
		@Size(max = 16384, message = "Reference SQL query must not exceed 16,384 characters.")
		String referenceQuery
) {
}
