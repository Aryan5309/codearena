package com.codearena.service.sql;

import com.codearena.service.sql.SqlResultComparator.SqlResultSet;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SqlExpectedResultParserTest {

	private final SqlExpectedResultParser parser = new SqlExpectedResultParser();
	private final SqlResultComparator comparator = new SqlResultComparator();

	@Test
	void parsesTypedValuesPreservingNullEmptyStringBooleanAndBigDecimal() {
		SqlResultSet parsed = parser.parse("""
				{
				  "columns": ["id", "label", "amount", "active"],
				  "rows": [
				    [1, null, 123456789012345.678901, true],
				    [2, "", 0.00, false],
				    [3, "NULL", 42, true]
				  ]
				}
				""");

		assertThat(parsed.columns()).containsExactly("id", "label", "amount", "active");
		assertThat(parsed.rows()).hasSize(3);

		assertThat(parsed.rows().get(0).get(0)).isInstanceOf(BigDecimal.class);
		assertThat(parsed.rows().get(0).get(1)).isNull();
		assertThat(parsed.rows().get(0).get(2)).isEqualTo(new BigDecimal("123456789012345.678901"));
		assertThat(parsed.rows().get(0).get(3)).isEqualTo(true);

		assertThat(parsed.rows().get(1).get(1)).isEqualTo("");
		assertThat((BigDecimal) parsed.rows().get(1).get(2)).isEqualByComparingTo(new BigDecimal("0.00"));
		assertThat(parsed.rows().get(1).get(3)).isEqualTo(false);

		assertThat(parsed.rows().get(2).get(1)).isEqualTo("NULL");
	}

	@Test
	void doesNotSilentlyCoerceStringsToNumbersOrBooleans() {
		SqlResultSet stringVersion = parser.parse("""
				{"columns":["val"],"rows":[["10"],["true"]]}
				""");
		SqlResultSet typedVersion = parser.parse("""
				{"columns":["val"],"rows":[[10],[true]]}
				""");

		assertThat(stringVersion.rows().get(0).get(0)).isInstanceOf(String.class);
		assertThat(stringVersion.rows().get(1).get(0)).isInstanceOf(String.class);
		assertThat(comparator.compare(stringVersion, typedVersion).matched()).isFalse();
	}

	@Test
	void parsesEmptyResultSetsWithValidColumns() {
		SqlResultSet parsed = parser.parse("""
				{"columns":["id","name"],"rows":[]}
				""");
		assertThat(parsed.columns()).containsExactly("id", "name");
		assertThat(parsed.rows()).isEmpty();
	}

	@Test
	void rejectsMalformedStructureMissingFieldsUnexpectedKeysAndBadRowWidths() {
		assertThatThrownBy(() -> parser.parse(null)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("   ")).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("{not-json")).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("{\"columns\":[\"a\"],\"rows\":[]} trailing"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("[]")).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("{\"columns\":[],\"rows\":[]}"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("{\"columns\":[\"a\"]}")).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("{\"columns\":[\" \"],\"rows\":[]}"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("{\"columns\":[\"a\",\"b\"],\"rows\":[[1]]}"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("{\"columns\":[\"a\"],\"rows\":[],\"extra\":123}"))
				.isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void rejectsNestedObjectsArraysAndExcessivelyLargePayloads() {
		assertThatThrownBy(() -> parser.parse("{\"columns\":[\"a\"],\"rows\":[[{\"nested\":1}]]}"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> parser.parse("{\"columns\":[\"a\"],\"rows\":[[[1,2]]]}"))
				.isInstanceOf(IllegalArgumentException.class);

		String oversized = "{\"columns\":[\"a\"],\"rows\":[[\""
				+ "x".repeat(SqlExpectedResultParser.MAX_JSON_LENGTH)
				+ "\"]]}";
		assertThatThrownBy(() -> parser.parse(oversized))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("maximum allowed size");
	}

	@Test
	void rejectsDuplicateJsonKeysDuplicateColumnNamesAndUtf8ByteOverflow() {
		assertThatThrownBy(() -> parser.parse("{\"columns\":[\"id\"],\"columns\":[\"name\"],\"rows\":[]}"))
				.isInstanceOf(IllegalArgumentException.class);

		assertThatThrownBy(() -> parser.parse("{\"columns\":[\"id\",\"ID\"],\"rows\":[[1,2]]}"))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("Duplicate column");

		// Multi-byte UTF-8 chars overflow byte limit even when char length < MAX_JSON_LENGTH
		String multiByte = "{\"columns\":[\"a\"],\"rows\":[[\"" + "é".repeat(70_000) + "\"]]}";
		assertThat(multiByte.length()).isLessThan(SqlExpectedResultParser.MAX_JSON_LENGTH);
		assertThatThrownBy(() -> parser.parse(multiByte))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("bytes");
	}
}
