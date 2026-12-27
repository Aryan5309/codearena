package com.codearena.sqlrunner.sandbox;

import com.codearena.sqlrunner.contract.SqlChallengeMode;
import com.codearena.sqlrunner.contract.SqlRunnerColumn;
import java.util.List;

/**
 * Isolated MySQL 8.0 sandbox execution boundary.
 * Implementations must operate ONLY against an isolated ephemeral sandbox (never platform TiDB).
 */
public interface SqlSandboxExecutor {

	record SandboxQueryResult(
			List<SqlRunnerColumn> columns,
			List<List<Object>> rows,
			long executionTimeMs,
			boolean rowLimitExceeded
	) {
	}

	/**
	 * Returns {@code true} only when a real isolated MySQL sandbox backend is provisioned and ready.
	 */
	boolean isAvailable();

	SandboxHandle provision(String executionId, SqlChallengeMode mode);

	void loadSchemaAndDataset(SandboxHandle handle, String schemaSql, String seedSql);

	SandboxQueryResult executeQuery(
			SandboxHandle handle,
			String query,
			String verificationQuery,
			SqlChallengeMode mode,
			int timeoutMs,
			int maxRows
	);

	void terminate(SandboxHandle handle);

	void cleanup(SandboxHandle handle);
}
