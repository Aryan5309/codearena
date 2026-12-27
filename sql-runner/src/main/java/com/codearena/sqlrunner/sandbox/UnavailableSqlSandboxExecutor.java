package com.codearena.sqlrunner.sandbox;

import com.codearena.sqlrunner.contract.SqlChallengeMode;
import org.springframework.stereotype.Component;

/**
 * Default production fail-closed {@link SqlSandboxExecutor} for Stage 19.2B.
 * No real MySQL sandbox is connected yet — NEVER returns fake SQL results.
 */
@Component
public class UnavailableSqlSandboxExecutor implements SqlSandboxExecutor {

	private static final String MSG =
			"Isolated MySQL sandbox is not available. SQL execution is disabled in Stage 19.2B.";

	@Override
	public boolean isAvailable() {
		return false;
	}

	@Override
	public SandboxHandle provision(String executionId, SqlChallengeMode mode) {
		throw new SandboxUnavailableException(MSG);
	}

	@Override
	public void loadSchemaAndDataset(SandboxHandle handle, String schemaSql, String seedSql) {
		throw new SandboxUnavailableException(MSG);
	}

	@Override
	public SandboxQueryResult executeQuery(
			SandboxHandle handle,
			String query,
			String verificationQuery,
			SqlChallengeMode mode,
			int timeoutMs,
			int maxRows
	) {
		throw new SandboxUnavailableException(MSG);
	}

	@Override
	public void terminate(SandboxHandle handle) {
		// No real sandbox resources exist to terminate in fail-closed mode.
	}

	@Override
	public void cleanup(SandboxHandle handle) {
		// No real sandbox resources exist to clean up in fail-closed mode.
	}
}
