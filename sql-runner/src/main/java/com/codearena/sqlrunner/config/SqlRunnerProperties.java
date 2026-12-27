package com.codearena.sqlrunner.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Server-controlled configuration and hard ceilings for {@code sql-runner}.
 */
@ConfigurationProperties(prefix = "sql-runner")
public class SqlRunnerProperties {

	public static final int HARD_MAX_EXECUTION_MS = 2_000;
	public static final int HARD_MAX_WATCHDOG_MS = 3_000;
	public static final int HARD_MAX_ROWS = 500;
	public static final int HARD_MAX_OUTPUT_BYTES = 262_144;
	public static final int HARD_MAX_CONCURRENCY = 8;

	private String internalToken = "";
	private boolean dmlEnabled = false;
	private int maxConcurrency = 2;
	private int maxExecutionMs = 2_000;
	private int watchdogTimeoutMs = 3_000;
	private int maxRows = 500;
	private int maxOutputBytes = 262_144;
	private long reaperIntervalMs = 60_000L;
	private long reaperMaxAgeMs = 60_000L;

	public String getInternalToken() {
		return internalToken;
	}

	public void setInternalToken(String internalToken) {
		this.internalToken = internalToken != null ? internalToken : "";
	}

	public boolean isDmlEnabled() {
		return dmlEnabled;
	}

	public void setDmlEnabled(boolean dmlEnabled) {
		this.dmlEnabled = dmlEnabled;
	}

	public int getMaxConcurrency() {
		return maxConcurrency;
	}

	public void setMaxConcurrency(int maxConcurrency) {
		if (maxConcurrency < 1 || maxConcurrency > HARD_MAX_CONCURRENCY) {
			throw new IllegalArgumentException("maxConcurrency must be between 1 and " + HARD_MAX_CONCURRENCY + ".");
		}
		this.maxConcurrency = maxConcurrency;
	}

	public int getMaxExecutionMs() {
		return maxExecutionMs;
	}

	public void setMaxExecutionMs(int maxExecutionMs) {
		if (maxExecutionMs < 100 || maxExecutionMs > HARD_MAX_EXECUTION_MS) {
			throw new IllegalArgumentException("maxExecutionMs must be between 100 and " + HARD_MAX_EXECUTION_MS + ".");
		}
		this.maxExecutionMs = maxExecutionMs;
	}

	public int getWatchdogTimeoutMs() {
		return watchdogTimeoutMs;
	}

	public void setWatchdogTimeoutMs(int watchdogTimeoutMs) {
		if (watchdogTimeoutMs < 500 || watchdogTimeoutMs > HARD_MAX_WATCHDOG_MS) {
			throw new IllegalArgumentException("watchdogTimeoutMs must be between 500 and " + HARD_MAX_WATCHDOG_MS + ".");
		}
		this.watchdogTimeoutMs = watchdogTimeoutMs;
	}

	public int getMaxRows() {
		return maxRows;
	}

	public void setMaxRows(int maxRows) {
		if (maxRows < 1 || maxRows > HARD_MAX_ROWS) {
			throw new IllegalArgumentException("maxRows must be between 1 and " + HARD_MAX_ROWS + ".");
		}
		this.maxRows = maxRows;
	}

	public int getMaxOutputBytes() {
		return maxOutputBytes;
	}

	public void setMaxOutputBytes(int maxOutputBytes) {
		if (maxOutputBytes < 1_024 || maxOutputBytes > HARD_MAX_OUTPUT_BYTES) {
			throw new IllegalArgumentException("maxOutputBytes must be between 1024 and " + HARD_MAX_OUTPUT_BYTES + ".");
		}
		this.maxOutputBytes = maxOutputBytes;
	}

	public long getReaperIntervalMs() {
		return reaperIntervalMs;
	}

	public void setReaperIntervalMs(long reaperIntervalMs) {
		this.reaperIntervalMs = reaperIntervalMs;
	}

	public long getReaperMaxAgeMs() {
		return reaperMaxAgeMs;
	}

	public void setReaperMaxAgeMs(long reaperMaxAgeMs) {
		this.reaperMaxAgeMs = reaperMaxAgeMs;
	}
}
