package com.codearena.service.sql.runner;

/**
 * Execution outcome returned by the isolated SQL runner service.
 * Separate from grading verdicts ({@code ACCEPTED}/{@code WRONG_ANSWER}), which are computed
 * server-side by {@link com.codearena.service.sql.SqlResultComparator}.
 */
public enum SqlRunnerExecutionStatus {
	SUCCEEDED,
	SQL_ERROR,
	TIME_LIMIT_EXCEEDED,
	ROW_LIMIT_EXCEEDED,
	OUTPUT_LIMIT_EXCEEDED,
	UNAVAILABLE,
	AUTH_FAILED
}
