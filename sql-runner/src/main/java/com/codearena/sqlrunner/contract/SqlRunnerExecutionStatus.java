package com.codearena.sqlrunner.contract;

public enum SqlRunnerExecutionStatus {
	SUCCEEDED,
	SQL_ERROR,
	TIME_LIMIT_EXCEEDED,
	ROW_LIMIT_EXCEEDED,
	OUTPUT_LIMIT_EXCEEDED,
	UNAVAILABLE,
	AUTH_FAILED
}
