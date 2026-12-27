package com.codearena.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Validated request body for creating or updating a trusted admin SQL test case.
 */
public record AdminSqlTestCaseRequest(
		@Size(max = 120, message = "Test case name must not exceed 120 characters.")
		String name,
		@NotBlank(message = "Seed SQL is required.")
		@Size(max = 65535, message = "Seed SQL is too long.")
		String seedSql,
		@Size(max = 8000, message = "Verification query is too long.")
		String verificationQuery,
		@NotBlank(message = "Expected result JSON is required.")
		@Size(max = 131072, message = "Expected result JSON is too long.")
		String expectedResultJson,
		@NotNull(message = "Sample flag is required.")
		Boolean sample,
		@Min(value = 0, message = "Order index must be zero or positive.")
		Integer orderIndex
) {
}
