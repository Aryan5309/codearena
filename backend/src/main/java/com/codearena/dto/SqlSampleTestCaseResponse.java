package com.codearena.dto;

/**
 * Student-facing sample test case preview. Only {@code sample = true} rows may be serialized here.
 * Omits raw {@code seedSql} and {@code verificationQuery}.
 */
public record SqlSampleTestCaseResponse(
		Long id,
		String name,
		Integer orderIndex,
		String expectedResultJson
) {
}
