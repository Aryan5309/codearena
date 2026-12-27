package com.codearena.service.sql.runner;

import com.codearena.entity.SqlChallengeMode;
import com.codearena.service.sql.SqlExpectedResultParser;
import com.codearena.service.sql.SqlResultComparator;
import com.codearena.service.sql.SqlResultComparator.SqlResultSet;
import com.codearena.service.sql.runner.DeterministicMockSqlRunnerClient.Scenario;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SqlRunnerContractTest {

	private final ObjectMapper mapper = new ObjectMapper()
			.enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS);
	private final SqlResultComparator comparator = new SqlResultComparator();
	private final SqlExpectedResultParser parser = new SqlExpectedResultParser();

	private SqlRunnerExecuteRequest validRequest() {
		return new SqlRunnerExecuteRequest(
				"corr-123",
				"select-employees",
				SqlChallengeMode.QUERY,
				"SELECT id, name, salary, active FROM employees;",
				"CREATE TABLE employees (id BIGINT, name VARCHAR(50), salary DECIMAL(10,2), active BOOLEAN);",
				2000,
				500,
				SqlRunnerExecuteRequest.DEFAULT_MAX_OUTPUT_BYTES,
				List.of(new SqlRunnerTestCasePayload(1L, 0, "INSERT INTO employees VALUES (1, 'Alice', 75000.50, TRUE);", null))
		);
	}

	@Test
	void validatesExecuteRequestFieldsAndBounds() {
		SqlRunnerTestCasePayload tc = new SqlRunnerTestCasePayload(1L, 0, "INSERT INTO t VALUES (1);", null);

		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				" ", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				2000, 500, 262144, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);

		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "a".repeat(SqlRunnerExecuteRequest.MAX_QUERY_LENGTH + 1),
				"CREATE TABLE t(id INT);", 2000, 500, 262144, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);

		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				50, 500, 262144, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);

		// Strict approved boundary checks: min, max, min-1, max+1 (no silent clamping)
		assertThat(new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				100, 1, 1024, List.of(tc)
		).maxExecutionMs()).isEqualTo(100);
		assertThat(new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				2000, 500, 262144, List.of(tc)
		).maxRows()).isEqualTo(500);

		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				99, 500, 262144, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				2001, 500, 262144, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);

		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				2000, 0, 262144, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				2000, 501, 262144, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);

		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				2000, 500, 1023, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				2000, 500, 262145, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);

		// Validate request enforces the same maxExecutionMs and maxRows caps
		assertThatThrownBy(() -> new SqlRunnerValidateRequest(
				"v1", "slug", SqlChallengeMode.QUERY, "CREATE TABLE t(id INT);", "SELECT 1;",
				2001, 500, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new SqlRunnerValidateRequest(
				"v1", "slug", SqlChallengeMode.QUERY, "CREATE TABLE t(id INT);", "SELECT 1;",
				2000, 501, List.of(tc)
		)).isInstanceOf(IllegalArgumentException.class);

		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				2000, 500, 262144, List.of()
		)).isInstanceOf(IllegalArgumentException.class);

		List<SqlRunnerTestCasePayload> tooMany = new ArrayList<>();
		for (int i = 0; i < 21; i++) {
			tooMany.add(new SqlRunnerTestCasePayload((long) i + 1, i, "INSERT INTO t VALUES (" + i + ");", null));
		}
		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "slug", SqlChallengeMode.QUERY, "SELECT 1;", "CREATE TABLE t(id INT);",
				2000, 500, 262144, tooMany
		)).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void validatesTestCaseResultRowWidthWhenSucceeded() {
		List<SqlRunnerColumn> cols = List.of(
				new SqlRunnerColumn("id", "BIGINT", false),
				new SqlRunnerColumn("name", "VARCHAR", true)
		);
		assertThatThrownBy(() -> new SqlRunnerTestCaseResult(
				1L, 0, SqlRunnerExecutionStatus.SUCCEEDED, cols,
				List.of(List.of(1)), 5L, false, null, null
		)).isInstanceOf(IllegalArgumentException.class);

		assertThatThrownBy(() -> new SqlRunnerExecuteResponse(
				"", SqlRunnerExecutionStatus.SUCCEEDED, List.of(), 0L, false, null, null
		)).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void roundTripsTypedResponseJsonPreservingNullEmptyStringBooleanAndBigDecimal() throws Exception {
		SqlRunnerClient mock = new DeterministicMockSqlRunnerClient(Scenario.SUCCESS_SELECT);
		SqlRunnerExecuteResponse response = mock.execute(validRequest());

		String json = mapper.writeValueAsString(response);
		SqlRunnerExecuteResponse deserialized = mapper.readValue(json, SqlRunnerExecuteResponse.class);

		assertThat(deserialized.correlationId()).isEqualTo("corr-123");
		assertThat(deserialized.status()).isEqualTo(SqlRunnerExecutionStatus.SUCCEEDED);
		assertThat(deserialized.errorCode()).isEqualTo("MOCK_ONLY");

		SqlRunnerTestCaseResult tcResult = deserialized.results().get(0);
		assertThat(tcResult.rows().get(0).get(2)).isEqualTo(new BigDecimal("75000.50"));
		assertThat(tcResult.rows().get(0).get(3)).isEqualTo(true);
		assertThat(tcResult.rows().get(1).get(1)).isEqualTo("");
		assertThat(tcResult.rows().get(1).get(2)).isNull();

		SqlResultSet expected = parser.parse("""
				{
				  "columns": ["id", "name", "salary", "active"],
				  "rows": [
				    [1, "Alice", 75000.5, true],
				    [2, "", null, false]
				  ]
				}
				""");
		assertThat(comparator.compare(expected, tcResult.toResultSet()).matched()).isTrue();
	}

	@Test
	void coversAllDeterministicMockScenariosWithoutClaimingRealExecution() {
		SqlRunnerExecuteRequest req = validRequest();

		SqlRunnerExecuteResponse empty = new DeterministicMockSqlRunnerClient(Scenario.EMPTY_RESULT).execute(req);
		assertThat(empty.status()).isEqualTo(SqlRunnerExecutionStatus.SUCCEEDED);
		assertThat(empty.results().get(0).rows()).isEmpty();
		assertThat(empty.errorMessage()).contains("no SQL executed");

		SqlRunnerExecuteResponse syntax = new DeterministicMockSqlRunnerClient(Scenario.SYNTAX_ERROR).execute(req);
		assertThat(syntax.status()).isEqualTo(SqlRunnerExecutionStatus.SQL_ERROR);
		assertThatThrownBy(() -> syntax.results().get(0).toResultSet()).isInstanceOf(IllegalStateException.class);

		SqlRunnerExecuteResponse timeout = new DeterministicMockSqlRunnerClient(Scenario.TIMEOUT).execute(req);
		assertThat(timeout.status()).isEqualTo(SqlRunnerExecutionStatus.TIME_LIMIT_EXCEEDED);

		SqlRunnerExecuteResponse rowLimit = new DeterministicMockSqlRunnerClient(Scenario.ROW_LIMIT_EXCEEDED).execute(req);
		assertThat(rowLimit.status()).isEqualTo(SqlRunnerExecutionStatus.ROW_LIMIT_EXCEEDED);
		assertThat(rowLimit.truncated()).isTrue();

		SqlRunnerExecuteResponse outputLimit = new DeterministicMockSqlRunnerClient(Scenario.OUTPUT_LIMIT_EXCEEDED).execute(req);
		assertThat(outputLimit.status()).isEqualTo(SqlRunnerExecutionStatus.OUTPUT_LIMIT_EXCEEDED);
		assertThat(outputLimit.truncated()).isTrue();

		SqlRunnerExecuteResponse unavailable = new DeterministicMockSqlRunnerClient(Scenario.UNAVAILABLE).execute(req);
		assertThat(unavailable.status()).isEqualTo(SqlRunnerExecutionStatus.UNAVAILABLE);
		assertThat(unavailable.results()).isEmpty();

		SqlRunnerExecuteResponse authFailed = new DeterministicMockSqlRunnerClient(Scenario.AUTH_FAILED).execute(req);
		assertThat(authFailed.status()).isEqualTo(SqlRunnerExecutionStatus.AUTH_FAILED);
		assertThat(authFailed.results()).isEmpty();
	}

	@Test
	void supportsValidateReferenceSolutionAndHealthContracts() {
		SqlRunnerClient healthyMock = new DeterministicMockSqlRunnerClient(Scenario.SUCCESS_SELECT);
		SqlRunnerValidateRequest validateReq = new SqlRunnerValidateRequest(
				"val-1", "select-employees", SqlChallengeMode.QUERY,
				"CREATE TABLE employees (id INT);", "SELECT id FROM employees;",
				2000, 500,
				List.of(new SqlRunnerTestCasePayload(1L, 0, "INSERT INTO employees VALUES (1);", null))
		);
		SqlRunnerExecuteResponse valResp = healthyMock.validateReferenceSolution(validateReq);
		assertThat(valResp.correlationId()).isEqualTo("val-1");
		assertThat(valResp.errorCode()).isEqualTo("MOCK_ONLY");
		assertThat(healthyMock.checkHealth().status()).isEqualTo("MOCK_UP");

		assertThat(new DeterministicMockSqlRunnerClient(Scenario.UNAVAILABLE).checkHealth().status()).isEqualTo("DOWN");
		assertThat(new DeterministicMockSqlRunnerClient(Scenario.AUTH_FAILED).checkHealth().status()).isEqualTo("UNAUTHORIZED");
	}
}
