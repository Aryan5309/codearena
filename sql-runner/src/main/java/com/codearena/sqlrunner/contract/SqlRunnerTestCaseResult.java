package com.codearena.sqlrunner.contract;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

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
			throw new IllegalArgumentException("testCaseId must be positive.");
		}
		if (orderIndex < 0) {
			throw new IllegalArgumentException("orderIndex must be non-negative.");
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
					throw new IllegalArgumentException("rows must not contain null entries.");
				}
				if (status == SqlRunnerExecutionStatus.SUCCEEDED && row.size() != columns.size()) {
					throw new IllegalArgumentException("Row width must match column count.");
				}
				safeRows.add(Collections.unmodifiableList(new ArrayList<>(row)));
			}
			rows = Collections.unmodifiableList(safeRows);
		}
	}
}
