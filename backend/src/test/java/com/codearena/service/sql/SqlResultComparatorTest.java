package com.codearena.service.sql;

import com.codearena.service.sql.SqlResultComparator.SqlComparisonOptions;
import com.codearena.service.sql.SqlResultComparator.SqlComparisonResult;
import com.codearena.service.sql.SqlResultComparator.SqlResultSet;
import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SqlResultComparatorTest {

	private final SqlResultComparator comparator = new SqlResultComparator();

	@Test
	void matchesIdenticalOrderedResultSets() {
		SqlResultSet expected = new SqlResultSet(
				List.of("id", "name"),
				List.of(List.of(1, "Alice"), List.of(2, "Bob"))
		);
		SqlResultSet actual = new SqlResultSet(
				List.of("id", "name"),
				List.of(List.of(1, "Alice"), List.of(2, "Bob"))
		);
		SqlComparisonResult result = comparator.compare(expected, actual, new SqlComparisonOptions(true, true, 6));
		assertThat(result.matched()).isTrue();
	}

	@Test
	void unorderedModeMatchesReorderedRowsAndPreservesDuplicateCounts() {
		SqlResultSet expected = new SqlResultSet(
				List.of("dept", "salary"),
				List.of(List.of("Eng", 100), List.of("Eng", 100), List.of("HR", 80))
		);
		SqlResultSet reordered = new SqlResultSet(
				List.of("dept", "salary"),
				List.of(List.of("HR", 80), List.of("Eng", 100), List.of("Eng", 100))
		);
		SqlResultSet wrongDuplicateCount = new SqlResultSet(
				List.of("dept", "salary"),
				List.of(List.of("Eng", 100), List.of("HR", 80), List.of("HR", 80))
		);

		assertThat(comparator.compare(expected, reordered).matched()).isTrue();
		assertThat(comparator.compare(expected, wrongDuplicateCount).matched()).isFalse();
	}

	@Test
	void orderSensitiveModeRejectsReorderedRows() {
		SqlResultSet expected = new SqlResultSet(
				List.of("id"),
				List.of(List.of(1), List.of(2))
		);
		SqlResultSet actual = new SqlResultSet(
				List.of("id"),
				List.of(List.of(2), List.of(1))
		);
		assertThat(comparator.compare(expected, actual, new SqlComparisonOptions(false, false, 6)).matched()).isTrue();
		assertThat(comparator.compare(expected, actual, new SqlComparisonOptions(true, false, 6)).matched()).isFalse();
	}

	@Test
	void enforcesColumnCountAndColumnNameCasePolicy() {
		SqlResultSet expected = new SqlResultSet(List.of("Employee_Id", "Name"), List.of(List.of(1, "A")));
		SqlResultSet lowerCols = new SqlResultSet(List.of("employee_id", "name"), List.of(List.of(1, "A")));
		SqlResultSet wrongCols = new SqlResultSet(List.of("id", "name"), List.of(List.of(1, "A")));
		SqlResultSet extraCol = new SqlResultSet(List.of("Employee_Id", "Name", "Extra"), List.of(List.of(1, "A", 0)));

		assertThat(comparator.compare(expected, lowerCols, new SqlComparisonOptions(false, false, 6)).matched()).isTrue();
		assertThat(comparator.compare(expected, lowerCols, new SqlComparisonOptions(false, true, 6)).matched()).isFalse();
		assertThat(comparator.compare(expected, wrongCols).matched()).isFalse();
		assertThat(comparator.compare(expected, extraCol).matched()).isFalse();
	}

	@Test
	void comparesNumericValuesByPrecisionWhileKeepingStringsDistinct() {
		SqlResultSet expected = new SqlResultSet(
				List.of("amount"),
				List.of(List.of(new BigDecimal("10.50")), List.of(0))
		);
		SqlResultSet equivalentNumeric = new SqlResultSet(
				List.of("amount"),
				List.of(List.of(10.5), List.of(new BigDecimal("0.000")))
		);
		SqlResultSet stringValue = new SqlResultSet(
				List.of("amount"),
				List.of(List.of("10.50"), List.of("0"))
		);

		assertThat(comparator.compare(expected, equivalentNumeric).matched()).isTrue();
		assertThat(comparator.compare(expected, stringValue).matched()).isFalse();

		SqlResultSet roundedA = new SqlResultSet(List.of("ratio"), List.of(List.of(new BigDecimal("0.333333"))));
		SqlResultSet roundedB = new SqlResultSet(List.of("ratio"), List.of(List.of(0.3333334)));
		assertThat(comparator.compare(roundedA, roundedB, new SqlComparisonOptions(true, false, 6)).matched()).isTrue();
		assertThat(comparator.compare(roundedA, roundedB, new SqlComparisonOptions(true, false, 7)).matched()).isFalse();
	}

	@Test
	void treatsNullDistinctFromEmptyStringAndLiteralNullText() {
		SqlResultSet withNull = new SqlResultSet(List.of("val"), List.of(Arrays.asList((Object) null)));
		SqlResultSet withEmpty = new SqlResultSet(List.of("val"), List.of(List.of("")));
		SqlResultSet withLiteral = new SqlResultSet(List.of("val"), List.of(List.of("NULL")));
		SqlResultSet withNullAgain = new SqlResultSet(List.of("val"), List.of(Arrays.asList((Object) null)));

		assertThat(comparator.compare(withNull, withNullAgain).matched()).isTrue();
		assertThat(comparator.compare(withNull, withEmpty).matched()).isFalse();
		assertThat(comparator.compare(withNull, withLiteral).matched()).isFalse();
	}

	@Test
	void preservesStrictStringComparisonAndHandlesBooleansAndEmptyResultSets() {
		SqlResultSet strA = new SqlResultSet(List.of("name"), List.of(List.of("Alice")));
		SqlResultSet strLower = new SqlResultSet(List.of("name"), List.of(List.of("alice")));
		SqlResultSet strPadded = new SqlResultSet(List.of("name"), List.of(List.of("Alice ")));
		assertThat(comparator.compare(strA, strLower).matched()).isFalse();
		assertThat(comparator.compare(strA, strPadded).matched()).isFalse();

		SqlResultSet boolTrue = new SqlResultSet(List.of("flag"), List.of(List.of(true)));
		SqlResultSet numOne = new SqlResultSet(List.of("flag"), List.of(List.of(1)));
		assertThat(comparator.compare(boolTrue, numOne).matched()).isFalse();

		SqlResultSet emptyA = new SqlResultSet(List.of("id", "name"), List.of());
		SqlResultSet emptyB = new SqlResultSet(List.of("id", "name"), List.of());
		SqlResultSet emptyDiffCol = new SqlResultSet(List.of("id"), List.of());
		assertThat(comparator.compare(emptyA, emptyB).matched()).isTrue();
		assertThat(comparator.compare(emptyA, emptyDiffCol).matched()).isFalse();
	}

	@Test
	void rejectsMalformedRowWidthsAndNonFiniteFloats() {
		assertThatThrownBy(() -> new SqlResultSet(List.of("a", "b"), List.of(List.of(1))))
				.isInstanceOf(IllegalArgumentException.class);

		SqlResultSet nanSet = new SqlResultSet(List.of("x"), List.of(List.of(Double.NaN)));
		assertThatThrownBy(() -> comparator.compare(nanSet, nanSet))
				.isInstanceOf(IllegalArgumentException.class);
	}
}
