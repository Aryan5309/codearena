package com.codearena.service.sql.runner;

/**
 * Abstraction for communicating with the isolated remote SQL runner service.
 * Implementations must NOT directly access TiDB or any platform database repository.
 *
 * <p>No production implementation is registered in Stage 19.2A; {@code SQL_RUNNER_ENABLED=false}
 * remains enforced and mock implementations live strictly under {@code src/test/java}.
 */
public interface SqlRunnerClient {

	SqlRunnerExecuteResponse execute(SqlRunnerExecuteRequest request);

	/**
	 * Validates an admin-authored reference solution against trusted test datasets.
	 * Contract only in Stage 19.2A — not exposed through any enabled HTTP endpoint yet.
	 */
	SqlRunnerExecuteResponse validateReferenceSolution(SqlRunnerValidateRequest request);

	/**
	 * Internal readiness check for the remote SQL runner service.
	 */
	SqlRunnerHealthResponse checkHealth();
}
