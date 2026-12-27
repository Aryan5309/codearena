package com.codearena.service.sql.runner;

import com.codearena.service.sql.SqlResultComparator.SqlResultSet;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

/**
 * Per-test-case typed execution result returned by the isolated SQL runner.
 */
public record SqlRunnerTestCaseResult(
		Long testCaseId,
		int orderIndex,
		SqlRunnerExecutionStatus status,
		List<SqlRunnerColumn> columns,
		List<List<Object>> rows,
		long executionTimeMs,
		boolean truncated,
		String errorCode,
		String errorMessage
) {
	public SqlRunnerTestCaseResult {
		if (testCaseId == null || testCaseId <= 0) {
			throw new IllegalArgumentException("testCaseId must be a positive number.");
		}
		if (orderIndex < 0) {
			throw new IllegalArgumentException("orderIndex must be zero or positive.");
		}
		Objects.requireNonNull(status, "status must not be null.");
		if (executionTimeMs < 0) {
			throw new IllegalArgumentException("executionTimeMs must be non-negative.");
		}

		columns = columns == null ? List.of() : List.copyOf(columns);
		if (rows == null) {
			rows = List.of();
		} else {
			List<List<Object>> safeRows = new ArrayList<>(rows.size());
			for (List<Object> row : rows) {
				if (row == null) {
					throw new IllegalArgumentException("rows must not contain null row lists.");
				}
				if (status == SqlRunnerExecutionStatus.SUCCEEDED && row.size() != columns.size()) {
					throw new IllegalArgumentException(
							"Row width (" + row.size() + ") does not match column count (" + columns.size() + ")."
					);
				}
				// Preserve null cell values while making each row immutable.
				safeRows.add(Collections.unmodifiableList(new ArrayList<>(row)));
			}
			rows = Collections.unmodifiableList(safeRows);
		}
	}

	/**
	 * Converts a successful runner result into a {@link SqlResultSet} for {@code SqlResultComparator}.
	 */
	public SqlResultSet toResultSet() {
		if (status != SqlRunnerExecutionStatus.SUCCEEDED) {
			throw new IllegalStateException("Cannot convert non-SUCCEEDED result (" + status + ") to SqlResultSet.");
		}
		List<String> names = columns.stream().map(SqlRunnerColumn::name).toList();
		return new SqlResultSet(names, rows);
	}
}
