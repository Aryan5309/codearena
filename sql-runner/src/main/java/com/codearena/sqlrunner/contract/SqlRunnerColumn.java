package com.codearena.sqlrunner.contract;

public record SqlRunnerColumn(String name, String sqlType, boolean nullable) {
	public SqlRunnerColumn {
		if (name == null || name.isBlank()) {
			throw new IllegalArgumentException("Column name must not be blank.");
		}
		sqlType = (sqlType == null || sqlType.isBlank()) ? "UNKNOWN" : sqlType.trim();
	}
}
