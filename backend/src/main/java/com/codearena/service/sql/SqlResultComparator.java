package com.codearena.service.sql;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/**
 * Pure, deterministic comparator for tabular SQL result sets.
 * Performs NO SQL execution and holds NO database connections.
 *
 * <p>Guarantees:
 * <ul>
 *   <li>Column-count and column-name verification respecting {@code caseSensitiveColumns}.</li>
 *   <li>Strict row-count verification.</li>
 *   <li>Duplicate rows are NEVER silently ignored (unordered mode uses exact multiset counts).</li>
 *   <li>{@code NULL} is strictly distinct from empty strings ({@code ""}) and literal {@code "NULL"}.</li>
 *   <li>Numeric values compare by mathematical value up to {@code numericScale} decimal places.</li>
 *   <li>Strings compare strictly without silent trimming or case folding.</li>
 * </ul>
 */
public class SqlResultComparator {

	public static final int DEFAULT_NUMERIC_SCALE = 6;

	public record SqlResultSet(List<String> columns, List<List<Object>> rows) {
		public SqlResultSet {
			if (columns == null) {
				throw new IllegalArgumentException("Result set columns must not be null.");
			}
			if (rows == null) {
				throw new IllegalArgumentException("Result set rows must not be null.");
			}
			for (String col : columns) {
				if (col == null) {
					throw new IllegalArgumentException("Column names must not be null.");
				}
			}
			for (List<Object> row : rows) {
				if (row == null) {
					throw new IllegalArgumentException("Result set rows must not contain null row entries.");
				}
				if (row.size() != columns.size()) {
					throw new IllegalArgumentException(
							"Row width (" + row.size() + ") does not match column count (" + columns.size() + ")."
					);
				}
			}
		}
	}

	public record SqlComparisonOptions(
			boolean orderSensitive,
			boolean caseSensitiveColumns,
			int numericScale
	) {
		public SqlComparisonOptions {
			if (numericScale < 0 || numericScale > 18) {
				throw new IllegalArgumentException("numericScale must be between 0 and 18.");
			}
		}

		public static SqlComparisonOptions defaults() {
			return new SqlComparisonOptions(false, false, DEFAULT_NUMERIC_SCALE);
		}
	}

	public record SqlComparisonResult(boolean matched, String reason) {
		public static SqlComparisonResult match() {
			return new SqlComparisonResult(true, "Result sets match.");
		}

		public static SqlComparisonResult mismatch(String reason) {
			return new SqlComparisonResult(false, reason);
		}
	}

	public SqlComparisonResult compare(SqlResultSet expected, SqlResultSet actual) {
		return compare(expected, actual, SqlComparisonOptions.defaults());
	}

	public SqlComparisonResult compare(
			SqlResultSet expected,
			SqlResultSet actual,
			SqlComparisonOptions options
	) {
		Objects.requireNonNull(expected, "expected result set must not be null.");
		Objects.requireNonNull(actual, "actual result set must not be null.");
		SqlComparisonOptions safeOptions = options != null ? options : SqlComparisonOptions.defaults();

		if (expected.columns().size() != actual.columns().size()) {
			return SqlComparisonResult.mismatch(
					"Column count mismatch: expected " + expected.columns().size()
							+ " but got " + actual.columns().size() + "."
			);
		}

		for (int i = 0; i < expected.columns().size(); i++) {
			String expCol = expected.columns().get(i);
			String actCol = actual.columns().get(i);
			boolean namesMatch = safeOptions.caseSensitiveColumns()
					? expCol.equals(actCol)
					: expCol.equalsIgnoreCase(actCol);
			if (!namesMatch) {
				return SqlComparisonResult.mismatch(
						"Column name mismatch at position " + (i + 1)
								+ ": expected '" + expCol + "' but got '" + actCol + "'."
				);
			}
		}

		if (expected.rows().size() != actual.rows().size()) {
			return SqlComparisonResult.mismatch(
					"Row count mismatch: expected " + expected.rows().size()
							+ " but got " + actual.rows().size() + "."
			);
		}

		if (expected.rows().isEmpty()) {
			return SqlComparisonResult.match();
		}

		if (safeOptions.orderSensitive()) {
			return compareOrdered(expected.rows(), actual.rows(), safeOptions.numericScale());
		}
		return compareUnorderedMultiset(expected.rows(), actual.rows(), safeOptions.numericScale());
	}

	private SqlComparisonResult compareOrdered(
			List<List<Object>> expectedRows,
			List<List<Object>> actualRows,
			int numericScale
	) {
		for (int r = 0; r < expectedRows.size(); r++) {
			List<Object> expRow = expectedRows.get(r);
			List<Object> actRow = actualRows.get(r);
			for (int c = 0; c < expRow.size(); c++) {
				String expToken = canonicalizeValue(expRow.get(c), numericScale);
				String actToken = canonicalizeValue(actRow.get(c), numericScale);
				if (!expToken.equals(actToken)) {
					return SqlComparisonResult.mismatch(
							"Value mismatch at row " + (r + 1) + ", column " + (c + 1) + "."
					);
				}
			}
		}
		return SqlComparisonResult.match();
	}

	private SqlComparisonResult compareUnorderedMultiset(
			List<List<Object>> expectedRows,
			List<List<Object>> actualRows,
			int numericScale
	) {
		Map<String, Integer> expectedCounts = new HashMap<>();
		for (List<Object> row : expectedRows) {
			String key = canonicalizeRow(row, numericScale);
			expectedCounts.merge(key, 1, Integer::sum);
		}

		Map<String, Integer> actualCounts = new HashMap<>();
		for (List<Object> row : actualRows) {
			String key = canonicalizeRow(row, numericScale);
			actualCounts.merge(key, 1, Integer::sum);
		}

		if (!expectedCounts.equals(actualCounts)) {
			return SqlComparisonResult.mismatch(
					"Result rows do not match expected values or duplicate row counts."
			);
		}
		return SqlComparisonResult.match();
	}

	private String canonicalizeRow(List<Object> row, int numericScale) {
		StringBuilder sb = new StringBuilder();
		for (int i = 0; i < row.size(); i++) {
			if (i > 0) {
				sb.append('\u001F');
			}
			String token = canonicalizeValue(row.get(i), numericScale);
			sb.append(token.length()).append(':').append(token);
		}
		return sb.toString();
	}

	private String canonicalizeValue(Object value, int numericScale) {
		if (value == null) {
			return "NULL";
		}
		if (value instanceof Boolean b) {
			return b ? "BOOL:1" : "BOOL:0";
		}
		if (value instanceof Number num) {
			BigDecimal bd = toBigDecimal(num);
			BigDecimal scaled = bd.setScale(numericScale, RoundingMode.HALF_UP).stripTrailingZeros();
			if (scaled.compareTo(BigDecimal.ZERO) == 0) {
				return "NUM:0";
			}
			return "NUM:" + scaled.toPlainString();
		}
		if (value instanceof String s) {
			return "STR:" + s;
		}
		return "OBJ:" + value.getClass().getSimpleName().toLowerCase(Locale.ROOT) + ":" + value;
	}

	private BigDecimal toBigDecimal(Number number) {
		if (number instanceof BigDecimal bd) {
			return bd;
		}
		if (number instanceof Double d) {
			if (!Double.isFinite(d)) {
				throw new IllegalArgumentException("Non-finite floating-point value in SQL result: " + d);
			}
			return BigDecimal.valueOf(d);
		}
		if (number instanceof Float f) {
			if (!Float.isFinite(f)) {
				throw new IllegalArgumentException("Non-finite floating-point value in SQL result: " + f);
			}
			return BigDecimal.valueOf(f.doubleValue());
		}
		return new BigDecimal(number.toString());
	}
}
