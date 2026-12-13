package com.codearena.service.execution;

/**
 * Internal execution input for a single test case.
 * Hidden test-case payloads must never be returned to student-facing DTOs.
 */
public record ExecutionTestCase(
		Long testCaseId,
		int orderIndex,
		boolean sample,
		String stdin,
		String expectedOutput
) {
}
