package com.codearena.service.sql;

import com.codearena.service.sql.SqlResultComparator.SqlResultSet;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.JsonNodeType;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Strict typed parser converting {@code sql_test_cases.expected_result_json} into
 * {@link SqlResultSet} for {@link SqlResultComparator}.
 *
 * <p>Rules:
 * <ul>
 *   <li>Root must be a JSON object containing only {@code columns} and {@code rows} arrays.</li>
 *   <li>{@code null} is preserved as Java {@code null} (distinct from {@code ""} and {@code "NULL"}).</li>
 *   <li>Strings remain {@link String} and are never coerced to numbers or booleans.</li>
 *   <li>Booleans remain {@link Boolean}.</li>
 *   <li>All JSON numbers parse strictly as {@link BigDecimal} (zero float precision drift).</li>
 *   <li>Nested objects/arrays inside cells, malformed JSON, trailing tokens, and oversized payloads are rejected.</li>
 * </ul>
 */
public class SqlExpectedResultParser {

	public static final int MAX_JSON_LENGTH = 131_072;
	public static final int MAX_COLUMNS = 100;
	public static final int MAX_ROWS = 500;

	private final ObjectMapper strictMapper;

	public SqlExpectedResultParser() {
		this.strictMapper = new ObjectMapper()
				.enable(JsonParser.Feature.STRICT_DUPLICATE_DETECTION)
				.enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS)
				.enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
	}

	public SqlResultSet parse(String expectedResultJson) {
		if (expectedResultJson == null || expectedResultJson.isBlank()) {
			throw new IllegalArgumentException("expected_result_json must not be blank.");
		}
		if (expectedResultJson.getBytes(StandardCharsets.UTF_8).length > MAX_JSON_LENGTH) {
			throw new IllegalArgumentException(
					"expected_result_json exceeds maximum allowed size of " + MAX_JSON_LENGTH + " bytes."
			);
		}

		JsonNode root;
		try {
			root = strictMapper.readTree(expectedResultJson);
		} catch (JsonProcessingException ex) {
			throw new IllegalArgumentException("expected_result_json is not valid JSON.", ex);
		}

		if (root == null || root.getNodeType() != JsonNodeType.OBJECT) {
			throw new IllegalArgumentException("expected_result_json root must be a JSON object.");
		}
		var fieldNames = root.fieldNames();
		while (fieldNames.hasNext()) {
			String field = fieldNames.next();
			if (!"columns".equals(field) && !"rows".equals(field)) {
				throw new IllegalArgumentException(
						"Unexpected field '" + field + "' in expected_result_json. Only 'columns' and 'rows' are allowed."
				);
			}
		}

		JsonNode columnsNode = root.get("columns");
		JsonNode rowsNode = root.get("rows");
		if (columnsNode == null || !columnsNode.isArray() || columnsNode.isEmpty()) {
			throw new IllegalArgumentException("expected_result_json must contain a non-empty 'columns' array.");
		}
		if (columnsNode.size() > MAX_COLUMNS) {
			throw new IllegalArgumentException("Column count exceeds maximum of " + MAX_COLUMNS + ".");
		}
		if (rowsNode == null || !rowsNode.isArray()) {
			throw new IllegalArgumentException("expected_result_json must contain a 'rows' array.");
		}
		if (rowsNode.size() > MAX_ROWS) {
			throw new IllegalArgumentException("Row count exceeds maximum of " + MAX_ROWS + ".");
		}

		List<String> columns = new ArrayList<>(columnsNode.size());
		Set<String> seenColumns = new HashSet<>();
		for (int i = 0; i < columnsNode.size(); i++) {
			JsonNode colNode = columnsNode.get(i);
			if (colNode == null || !colNode.isTextual() || colNode.asText().isBlank()) {
				throw new IllegalArgumentException("Column name at index " + i + " must be a non-blank string.");
			}
			String name = colNode.asText();
			if (!seenColumns.add(name.toLowerCase(Locale.ROOT))) {
				throw new IllegalArgumentException("Duplicate column name '" + name + "' in expected_result_json.");
			}
			columns.add(name);
		}

		int expectedWidth = columns.size();
		List<List<Object>> rows = new ArrayList<>(rowsNode.size());
		for (int r = 0; r < rowsNode.size(); r++) {
			JsonNode rowNode = rowsNode.get(r);
			if (rowNode == null || !rowNode.isArray()) {
				throw new IllegalArgumentException("Row " + (r + 1) + " must be a JSON array.");
			}
			if (rowNode.size() != expectedWidth) {
				throw new IllegalArgumentException(
						"Row " + (r + 1) + " length (" + rowNode.size() + ") does not match column count (" + expectedWidth + ")."
				);
			}

			List<Object> row = new ArrayList<>(expectedWidth);
			for (int c = 0; c < expectedWidth; c++) {
				row.add(parseCell(rowNode.get(c), r + 1, c + 1));
			}
			rows.add(Collections.unmodifiableList(row));
		}

		return new SqlResultSet(List.copyOf(columns), Collections.unmodifiableList(rows));
	}

	private Object parseCell(JsonNode cell, int rowNum, int colNum) {
		if (cell == null || cell.isNull()) {
			return null;
		}
		return switch (cell.getNodeType()) {
			case STRING -> cell.asText();
			case BOOLEAN -> cell.booleanValue();
			case NUMBER -> {
				BigDecimal decimal = cell.decimalValue();
				yield decimal;
			}
			default -> throw new IllegalArgumentException(
					"Unsupported JSON value type (" + cell.getNodeType()
							+ ") at row " + rowNum + ", column " + colNum
							+ ". Only string, number, boolean, or null are permitted."
			);
		};
	}
}
