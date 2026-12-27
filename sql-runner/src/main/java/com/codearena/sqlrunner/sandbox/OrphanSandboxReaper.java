package com.codearena.sqlrunner.sandbox;

import java.time.Duration;

/**
 * Contract for the 60-second background orphan-sandbox reaper that drops leaked
 * {@code sbx_*} schemas and {@code u_*} users after crashes or aborted executions.
 */
public interface OrphanSandboxReaper {

	void register(SandboxHandle handle);

	void unregister(String executionId);

	int sweepExpired(Duration maxAge);
}
