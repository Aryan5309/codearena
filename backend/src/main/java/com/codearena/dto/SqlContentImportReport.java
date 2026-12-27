package com.codearena.dto;

import java.util.List;

/**
 * Structured, credential-free report returned by the Stage 19.4 safe local SQL content importer.
 */
public record SqlContentImportReport(
		String databaseProduct,
		String databaseVersion,
		String databaseName,
		String packId,
		int totalInPack,
		int createdCount,
		int createdTestCasesCount,
		int alreadyIdenticalCount,
		int conflictSkippedCount,
		int skippedDmlCount,
		List<SqlContentImportItemResult> items
) {
	public enum Outcome {
		CREATED,
		ALREADY_IDENTICAL,
		CONFLICT_SKIPPED,
		SKIPPED_DML_PREP_ONLY
	}

	public record SqlContentImportItemResult(
			String slug,
			Long challengeId,
			Outcome outcome,
			String detail
	) {
	}
}
