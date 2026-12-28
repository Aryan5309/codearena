package com.codearena.dto;

import java.util.List;

/**
 * Credential-free report returned by the Stage 21 additive Master Coding Question Bank importer.
 */
public record Stage21ImportReport(
		boolean dryRun,
		String databaseProduct,
		String databaseVersion,
		String databaseName,
		int totalInBank,
		int createdCount,
		int createdTestCasesCount,
		int createdMetadataCount,
		int alreadyIdenticalCount,
		int duplicateSkippedCount,
		int conflictSkippedCount,
		int failedCount,
		List<Stage21ImportItemResult> items
) {
	public enum Outcome {
		WOULD_CREATE,
		CREATED,
		ALREADY_IDENTICAL,
		DUPLICATE_SKIPPED,
		CONFLICT_SKIPPED,
		FAILED
	}

	public record Stage21ImportItemResult(
			String stableKey,
			String slug,
			String subjectSlug,
			Long problemId,
			Outcome outcome,
			String detail
	) {
	}
}
