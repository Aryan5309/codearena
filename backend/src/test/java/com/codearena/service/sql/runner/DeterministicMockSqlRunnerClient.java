package com.codearena.service.sql.runner;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/**
 * Deterministic test-only implementation of {@link SqlRunnerClient}.
 *
 * <p>Lives strictly under {@code src/test/java} so it can NEVER be registered as a production
 * bean or fallback. Never executes SQL and never claims real SQL execution occurred.
 */
public class DeterministicMockSqlRunnerClient implements SqlRunnerClient {

	public enum Scenario {
		SUCCESS_SELECT,
		EMPTY_RESULT,
		SYNTAX_ERROR,
		TIMEOUT,
		ROW_LIMIT_EXCEEDED,
		OUTPUT_LIMIT_EXCEEDED,
		UNAVAILABLE,
		AUTH_FAILED
	}

	private final Scenario scenario;

	public DeterministicMockSqlRunnerClient(Scenario scenario) {
		this.scenario = Objects.requireNonNull(scenario, "scenario must not be null.");
	}

	@Override
	public SqlRunnerExecuteResponse execute(SqlRunnerExecuteRequest request) {
		Objects.requireNonNull(request, "request must not be null.");
		return buildResponse(request.correlationId(), request.testCases());
	}

	@Override
	public SqlRunnerExecuteResponse validateReferenceSolution(SqlRunnerValidateRequest request) {
		Objects.requireNonNull(request, "request must not be null.");
		return buildResponse(request.correlationId(), request.testCases());
	}

	@Override
	public SqlRunnerHealthResponse checkHealth() {
		return switch (scenario) {
			case UNAVAILABLE -> new SqlRunnerHealthResponse("DOWN", 0, 2);
			case AUTH_FAILED -> new SqlRunnerHealthResponse("UNAUTHORIZED", 0, 2);
			default -> new SqlRunnerHealthResponse("MOCK_UP", 2, 2);
		};
	}

	private SqlRunnerExecuteResponse buildResponse(
			String correlationId,
			List<SqlRunnerTestCasePayload> testCases
	) {
		return switch (scenario) {
			case SUCCESS_SELECT -> {
				List<SqlRunnerColumn> cols = List.of(
						new SqlRunnerColumn("id", "BIGINT", false),
						new SqlRunnerColumn("name", "VARCHAR", true),
						new SqlRunnerColumn("salary", "DECIMAL", true),
						new SqlRunnerColumn("active", "BOOLEAN", false)
				);
				List<List<Object>> rows = List.of(
						Arrays.asList(new BigDecimal("1"), "Alice", new BigDecimal("75000.50"), true),
						Arrays.asList(new BigDecimal("2"), "", null, false)
				);
				List<SqlRunnerTestCaseResult> results = testCases.stream()
						.map(tc -> new SqlRunnerTestCaseResult(
								tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.SUCCEEDED,
								cols, rows, 5L, false, "MOCK_ONLY", "Simulated result (no SQL executed)."
						))
						.toList();
				yield new SqlRunnerExecuteResponse(
						correlationId, SqlRunnerExecutionStatus.SUCCEEDED, results, 5L, false,
						"MOCK_ONLY", "Simulated result (no SQL executed)."
				);
			}
			case EMPTY_RESULT -> {
				List<SqlRunnerColumn> cols = List.of(new SqlRunnerColumn("id", "BIGINT", false));
				List<SqlRunnerTestCaseResult> results = testCases.stream()
						.map(tc -> new SqlRunnerTestCaseResult(
								tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.SUCCEEDED,
								cols, List.of(), 2L, false, "MOCK_ONLY", "Simulated empty result (no SQL executed)."
						))
						.toList();
				yield new SqlRunnerExecuteResponse(
						correlationId, SqlRunnerExecutionStatus.SUCCEEDED, results, 2L, false,
						"MOCK_ONLY", "Simulated empty result (no SQL executed)."
				);
			}
			case SYNTAX_ERROR -> {
				List<SqlRunnerTestCaseResult> results = testCases.stream()
						.map(tc -> new SqlRunnerTestCaseResult(
								tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.SQL_ERROR,
								List.of(), List.of(), 1L, false, "MOCK_SYNTAX_ERROR", "Simulated syntax error near 'FROM'."
						))
						.toList();
				yield new SqlRunnerExecuteResponse(
						correlationId, SqlRunnerExecutionStatus.SQL_ERROR, results, 1L, false,
						"MOCK_SYNTAX_ERROR", "Simulated syntax error near 'FROM'."
				);
			}
			case TIMEOUT -> {
				List<SqlRunnerTestCaseResult> results = testCases.stream()
						.map(tc -> new SqlRunnerTestCaseResult(
								tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.TIME_LIMIT_EXCEEDED,
								List.of(), List.of(), 2000L, false, "MOCK_TIMEOUT", "Simulated query timeout."
						))
						.toList();
				yield new SqlRunnerExecuteResponse(
						correlationId, SqlRunnerExecutionStatus.TIME_LIMIT_EXCEEDED, results, 2000L, false,
						"MOCK_TIMEOUT", "Simulated query timeout."
				);
			}
			case ROW_LIMIT_EXCEEDED -> {
				List<SqlRunnerColumn> cols = List.of(new SqlRunnerColumn("id", "BIGINT", false));
				List<SqlRunnerTestCaseResult> results = testCases.stream()
						.map(tc -> new SqlRunnerTestCaseResult(
								tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.ROW_LIMIT_EXCEEDED,
								cols, List.of(), 120L, true, "MOCK_ROW_LIMIT", "Simulated row limit exceeded (max 500)."
						))
						.toList();
				yield new SqlRunnerExecuteResponse(
						correlationId, SqlRunnerExecutionStatus.ROW_LIMIT_EXCEEDED, results, 120L, true,
						"MOCK_ROW_LIMIT", "Simulated row limit exceeded (max 500)."
				);
			}
			case OUTPUT_LIMIT_EXCEEDED -> {
				List<SqlRunnerTestCaseResult> results = testCases.stream()
						.map(tc -> new SqlRunnerTestCaseResult(
								tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.OUTPUT_LIMIT_EXCEEDED,
								List.of(), List.of(), 140L, true, "MOCK_OUTPUT_LIMIT", "Simulated output size exceeded (max 256 KB)."
						))
						.toList();
				yield new SqlRunnerExecuteResponse(
						correlationId, SqlRunnerExecutionStatus.OUTPUT_LIMIT_EXCEEDED, results, 140L, true,
						"MOCK_OUTPUT_LIMIT", "Simulated output size exceeded (max 256 KB)."
				);
			}
			case UNAVAILABLE -> new SqlRunnerExecuteResponse(
					correlationId, SqlRunnerExecutionStatus.UNAVAILABLE, List.of(), 0L, false,
					"MOCK_RUNNER_UNAVAILABLE", "Simulated runner unavailable."
			);
			case AUTH_FAILED -> new SqlRunnerExecuteResponse(
					correlationId, SqlRunnerExecutionStatus.AUTH_FAILED, List.of(), 0L, false,
					"MOCK_AUTH_FAILED", "Simulated runner authentication failure."
			);
		};
	}
}
