package com.codearena.service.sql.runner;

/**
 * Typed column metadata returned by the isolated SQL runner for tabular results.
 */
public record SqlRunnerColumn(
		String name,
		String sqlType,
		boolean nullable
) {
	public SqlRunnerColumn {
		if (name == null || name.isBlank()) {
			throw new IllegalArgumentException("Column name must not be blank.");
		}
		sqlType = (sqlType == null || sqlType.isBlank()) ? "UNKNOWN" : sqlType.trim();
	}
}
