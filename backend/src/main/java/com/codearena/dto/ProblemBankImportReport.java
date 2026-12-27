package com.codearena.dto;

import java.util.List;

/**
 * Credential-free report returned by the Stage 20 idempotent coding problem-bank importer.
 */
public record ProblemBankImportReport(
		String databaseProduct,
		String databaseVersion,
		String databaseName,
		int totalInBank,
		int createdCount,
		int createdTestCasesCount,
		int alreadyIdenticalCount,
		int conflictSkippedCount,
		List<ProblemBankImportItemResult> items
) {
	public enum Outcome {
		CREATED,
		ALREADY_IDENTICAL,
		CONFLICT_SKIPPED
	}

	public record ProblemBankImportItemResult(
			String slug,
			String subjectSlug,
			Long problemId,
			Outcome outcome,
			String detail
	) {
	}
}
