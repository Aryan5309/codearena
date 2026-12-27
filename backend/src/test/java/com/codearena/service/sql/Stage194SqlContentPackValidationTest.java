package com.codearena.service.sql;

import com.codearena.service.sql.SqlResultComparator.SqlComparisonOptions;
import com.codearena.service.sql.SqlResultComparator.SqlComparisonResult;
import com.codearena.service.sql.SqlResultComparator.SqlResultSet;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.InputStream;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.Date;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Validates the Stage 19.4 DBMS SQL Challenge Content Pack JSON:
 * <ul>
 *   <li>Strict expected-result JSON parsing via {@link SqlExpectedResultParser}</li>
 *   <li>Slug format, uniqueness, approved execution limits, and schema metadata structure</li>
 *   <li>Exact category and difficulty counts</li>
 *   <li>Independent H2 in-memory MODE=MySQL execution of all 30 reference queries against both
 *       sample and hidden datasets, compared via {@link SqlResultComparator}</li>
 * </ul>
 * NOTE: H2 MODE=MySQL is used strictly for offline reference-query math verification —
 * NOT a claim of live MySQL 8.0 or TiDB sandbox execution.
 */
class Stage194SqlContentPackValidationTest {

	private static final String PACK_RESOURCE = "/content/sql/dbms-sql-challenges-stage19-4.json";
	private static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9-]+$");
	private static final Set<String> VALID_TOPICS = Set.of("sql", "joins");

	private final ObjectMapper mapper = new ObjectMapper();
	private final SqlExpectedResultParser parser = new SqlExpectedResultParser();
	private final SqlResultComparator comparator = new SqlResultComparator();

	@Test
	void validatesStructureDistributionLimitsAndStrictParser() throws Exception {
		JsonNode pack = loadPack();
		JsonNode challenges = pack.get("challenges");
		assertThat(challenges).isNotNull();
		assertThat(challenges.isArray()).isTrue();
		assertThat(challenges.size()).isEqualTo(30);

		Set<String> slugs = new HashSet<>();
		Map<String, Integer> categoryCounts = new HashMap<>();
		Map<String, Integer> difficultyCounts = new HashMap<>();
		Map<String, Integer> topicCounts = new HashMap<>();

		for (JsonNode c : challenges) {
			String slug = c.path("slug").asText();
			assertThat(slug)
					.matches(SLUG_PATTERN)
					.hasSizeBetween(2, 120);
			assertThat(slugs.add(slug))
					.as("Duplicate slug: %s", slug)
					.isTrue();

			assertThat(c.path("title").asText()).hasSizeBetween(3, 180);
			assertThat(c.path("subjectSlug").asText()).isEqualTo("dbms");
			String topicSlug = c.path("topicSlug").asText();
			assertThat(VALID_TOPICS).contains(topicSlug);
			topicCounts.merge(topicSlug, 1, Integer::sum);

			String difficulty = c.path("difficulty").asText();
			assertThat(Set.of("EASY", "MEDIUM", "HARD")).contains(difficulty);
			difficultyCounts.merge(difficulty, 1, Integer::sum);

			String category = c.path("category").asText();
			categoryCounts.merge(category, 1, Integer::sum);

			String mode = c.path("challengeMode").asText();
			assertThat(Set.of("QUERY", "DML")).contains(mode);
			if ("DML".equals(mode)) {
				assertThat(c.path("published").asBoolean())
						.as("DML challenge %s must remain unpublished while DML execution is disabled", slug)
						.isFalse();
			}

			int maxExecMs = c.path("maxExecutionMs").asInt();
			int maxRows = c.path("maxRows").asInt();
			int xpReward = c.path("xpReward").asInt();
			assertThat(maxExecMs).isBetween(100, 2000);
			assertThat(maxRows).isBetween(1, 500);
			assertThat(xpReward).isBetween(0, 1000);

			assertThat(c.path("statement").asText()).isNotBlank();
			assertThat(c.path("schemaSql").asText()).isNotBlank();
			assertThat(c.path("starterQuery").asText()).isNotBlank();
			assertThat(c.path("referenceQuery").asText()).isNotBlank();
			assertThat(c.path("explanation").asText()).isNotBlank();
			assertThat(c.path("hints").isArray()).isTrue();
			assertThat(c.path("hints").size()).isGreaterThanOrEqualTo(1);

			JsonNode schemaSummary = mapper.readTree(c.path("schemaSummaryJson").asText());
			assertThat(schemaSummary.isObject()).isTrue();
			assertThat(schemaSummary.path("tables").isArray()).isTrue();
			assertThat(schemaSummary.path("tables").size()).isGreaterThanOrEqualTo(1);

			JsonNode testCases = c.path("testCases");
			assertThat(testCases.isArray()).isTrue();
			assertThat(testCases.size()).isEqualTo(2);

			long sampleCount = 0;
			for (JsonNode tc : testCases) {
				if (tc.path("sample").asBoolean()) {
					sampleCount++;
				}
				assertThat(tc.path("seedSql").asText()).isNotBlank();
				if ("DML".equals(mode)) {
					assertThat(tc.path("verificationQuery").asText())
							.as("DML test case in %s requires verificationQuery", slug)
							.isNotBlank();
				}
				SqlResultSet parsed = parser.parse(tc.path("expectedResultJson").asText());
				assertThat(parsed.columns()).isNotEmpty();
			}
			assertThat(sampleCount)
					.as("Challenge %s must have at least one sample test case", slug)
					.isGreaterThanOrEqualTo(1);
		}

		assertThat(categoryCounts)
				.containsEntry("Basic SELECT, WHERE, ORDER BY, LIMIT", 5)
				.containsEntry("Aggregate functions, GROUP BY, HAVING", 5)
				.containsEntry("JOINs", 5)
				.containsEntry("Subqueries", 5)
				.containsEntry("CTEs", 3)
				.containsEntry("Window functions", 4)
				.containsEntry("Basic DML concepts", 3);

		assertThat(difficultyCounts)
				.containsEntry("EASY", 7)
				.containsEntry("MEDIUM", 12)
				.containsEntry("HARD", 11);

		assertThat(topicCounts)
				.containsEntry("sql", 25)
				.containsEntry("joins", 5);
	}

	@Test
	void verifiesAll30ReferenceQueriesAgainstExpectedResultsInIsolatedH2() throws Exception {
		JsonNode pack = loadPack();
		JsonNode challenges = pack.get("challenges");

		int verifiedCases = 0;
		for (JsonNode c : challenges) {
			String slug = c.path("slug").asText();
			String mode = c.path("challengeMode").asText();
			String schemaSql = c.path("schemaSql").asText();
			String referenceQuery = c.path("referenceQuery").asText();
			boolean orderSensitive = c.path("orderSensitive").asBoolean();
			boolean caseSensitiveColumns = c.path("caseSensitiveColumns").asBoolean();

			SqlComparisonOptions options = new SqlComparisonOptions(
					orderSensitive,
					caseSensitiveColumns,
					SqlResultComparator.DEFAULT_NUMERIC_SCALE
			);

			for (JsonNode tc : c.path("testCases")) {
				String tcName = tc.path("name").asText();
				String seedSql = tc.path("seedSql").asText();
				String verificationQuery = tc.path("verificationQuery").isNull()
						? null
						: tc.path("verificationQuery").asText();
				SqlResultSet expected = parser.parse(tc.path("expectedResultJson").asText());

				String url = "jdbc:h2:mem:sqlpack_" + slug.replace('-', '_') + "_" + verifiedCases
						+ ";MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE";

				try (Connection conn = DriverManager.getConnection(url, "sa", "");
						Statement stmt = conn.createStatement()) {
					executeScript(stmt, schemaSql);
					executeScript(stmt, seedSql);

					SqlResultSet actual;
					if ("DML".equals(mode)) {
						stmt.execute(referenceQuery);
						try (ResultSet rs = stmt.executeQuery(verificationQuery)) {
							actual = toResultSet(rs);
						}
					} else {
						try (ResultSet rs = stmt.executeQuery(referenceQuery)) {
							actual = toResultSet(rs);
						}
					}

					SqlComparisonResult cmp = comparator.compare(expected, actual, options);
					assertThat(cmp.matched())
							.as("Mismatch for %s [%s]: %s | expected=%s | actual=%s",
									slug, tcName, cmp.reason(), expected, actual)
							.isTrue();
					verifiedCases++;
				}
			}
		}

		assertThat(verifiedCases).isEqualTo(60);
	}

	private JsonNode loadPack() throws Exception {
		try (InputStream is = getClass().getResourceAsStream(PACK_RESOURCE)) {
			assertThat(is).as("Missing content pack resource %s", PACK_RESOURCE).isNotNull();
			return mapper.readTree(is);
		}
	}

	private void executeScript(Statement stmt, String sql) throws Exception {
		for (String part : sql.split(";")) {
			String trimmed = part.trim();
			if (!trimmed.isEmpty()) {
				stmt.execute(trimmed);
			}
		}
	}

	private SqlResultSet toResultSet(ResultSet rs) throws Exception {
		ResultSetMetaData meta = rs.getMetaData();
		int colCount = meta.getColumnCount();
		List<String> columns = new ArrayList<>(colCount);
		for (int i = 1; i <= colCount; i++) {
			columns.add(meta.getColumnLabel(i));
		}

		List<List<Object>> rows = new ArrayList<>();
		while (rs.next()) {
			List<Object> row = new ArrayList<>(colCount);
			for (int i = 1; i <= colCount; i++) {
				Object val = rs.getObject(i);
				if (val instanceof Date date) {
					row.add(date.toString());
				} else if (val instanceof BigDecimal bd) {
					row.add(bd);
				} else if (val instanceof Number num) {
					row.add(new BigDecimal(num.toString()));
				} else {
					row.add(val);
				}
			}
			rows.add(row);
		}
		return new SqlResultSet(columns, rows);
	}
}
