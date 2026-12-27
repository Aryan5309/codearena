package com.codearena.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Administrative request to add or edit a problem test case.
 */
public record AdminTestCaseRequest(
		@NotNull(message = "Test case input is required.")
		String inputData,

		@NotNull(message = "Expected output is required.")
		String expectedOutput,

		Boolean sample,

		@Min(value = 0, message = "Order index must be zero or positive.")
		Integer orderIndex
) {
}
