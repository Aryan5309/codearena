package com.codearena.sqlrunner.service;

import com.codearena.sqlrunner.config.SqlRunnerProperties;
import com.codearena.sqlrunner.contract.SqlChallengeMode;
import com.codearena.sqlrunner.contract.SqlRunnerExecuteRequest;
import com.codearena.sqlrunner.contract.SqlRunnerExecuteResponse;
import com.codearena.sqlrunner.contract.SqlRunnerExecutionStatus;
import com.codearena.sqlrunner.contract.SqlRunnerHealthResponse;
import com.codearena.sqlrunner.contract.SqlRunnerTestCasePayload;
import com.codearena.sqlrunner.contract.SqlRunnerTestCaseResult;
import com.codearena.sqlrunner.contract.SqlRunnerValidateRequest;
import com.codearena.sqlrunner.sandbox.OrphanSandboxReaper;
import com.codearena.sqlrunner.sandbox.SandboxHandle;
import com.codearena.sqlrunner.sandbox.SandboxUnavailableException;
import com.codearena.sqlrunner.sandbox.SqlSandboxExecutor;
import com.codearena.sqlrunner.sandbox.SqlSandboxExecutor.SandboxQueryResult;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.AtomicInteger;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Coordinates the isolated SQL execution lifecycle with bounded concurrency, server-enforced
 * timeouts, row/output caps, error sanitization, orphan reaper registration, and fail-closed
 * behavior whenever no real MySQL sandbox is available.
 */
@Service
public class SqlExecutionOrchestrator {

	private static final Logger log = LoggerFactory.getLogger(SqlExecutionOrchestrator.class);

	private final SqlRunnerProperties properties;
	private final SqlSandboxExecutor sandboxExecutor;
	private final OrphanSandboxReaper orphanReaper;
	private final ObjectMapper objectMapper;
	private final Semaphore concurrencyPermits;
	private final ExecutorService boundedExecutor;

	public SqlExecutionOrchestrator(
			SqlRunnerProperties properties,
			SqlSandboxExecutor sandboxExecutor,
			OrphanSandboxReaper orphanReaper,
			ObjectMapper objectMapper
	) {
		this.properties = properties;
		this.sandboxExecutor = sandboxExecutor;
		this.orphanReaper = orphanReaper;
		this.objectMapper = objectMapper;
		int maxConcurrency = properties.getMaxConcurrency();
		this.concurrencyPermits = new Semaphore(maxConcurrency, true);
		AtomicInteger threadSeq = new AtomicInteger(1);
		this.boundedExecutor = Executors.newFixedThreadPool(maxConcurrency, runnable -> {
			Thread t = new Thread(runnable, "sql-runner-worker-" + threadSeq.getAndIncrement());
			t.setDaemon(true);
			return t;
		});
	}

	public SqlRunnerExecuteResponse execute(SqlRunnerExecuteRequest request) {
		if (request.mode() == SqlChallengeMode.DML && !properties.isDmlEnabled()) {
			throw new IllegalArgumentException("DML mode is currently disabled. Only QUERY mode is permitted.");
		}
		return runBatch(
				request.correlationId(),
				request.mode(),
				request.schemaSql(),
				request.query(),
				Math.min(request.maxExecutionMs(), properties.getMaxExecutionMs()),
				Math.min(request.maxRows(), properties.getMaxRows()),
				Math.min(request.maxOutputBytes(), properties.getMaxOutputBytes()),
				request.testCases()
		);
	}

	public SqlRunnerExecuteResponse validate(SqlRunnerValidateRequest request) {
		if (request.mode() == SqlChallengeMode.DML && !properties.isDmlEnabled()) {
			throw new IllegalArgumentException("DML mode is currently disabled. Only QUERY mode is permitted.");
		}
		return runBatch(
				request.correlationId(),
				request.mode(),
				request.schemaSql(),
				request.referenceQuery(),
				Math.min(request.maxExecutionMs(), properties.getMaxExecutionMs()),
				Math.min(request.maxRows(), properties.getMaxRows()),
				properties.getMaxOutputBytes(),
				request.testCases()
		);
	}

	public SqlRunnerHealthResponse getHealth() {
		String status = sandboxExecutor.isAvailable() ? "UP" : "DOWN";
		return new SqlRunnerHealthResponse(
				status,
				concurrencyPermits.availablePermits(),
				properties.getMaxConcurrency()
		);
	}

	private SqlRunnerExecuteResponse runBatch(
			String correlationId,
			SqlChallengeMode mode,
			String schemaSql,
			String query,
			int effectiveTimeoutMs,
			int effectiveMaxRows,
			int effectiveMaxOutputBytes,
			List<SqlRunnerTestCasePayload> testCases
	) {
		if (!concurrencyPermits.tryAcquire()) {
			throw new RunnerCapacityExhaustedException(
					"SQL runner is at capacity (" + properties.getMaxConcurrency() + " concurrent executions)."
			);
		}

		try {
			if (!sandboxExecutor.isAvailable()) {
				throw new SandboxUnavailableException(
						"Isolated MySQL sandbox is not available. SQL execution is disabled."
				);
			}

			long totalStart = System.currentTimeMillis();
			List<SqlRunnerTestCaseResult> results = new ArrayList<>(testCases.size());
			boolean anyTruncated = false;
			SqlRunnerExecutionStatus overallStatus = SqlRunnerExecutionStatus.SUCCEEDED;
			String overallCode = null;
			String overallMessage = null;

			for (SqlRunnerTestCasePayload tc : testCases) {
				SqlRunnerTestCaseResult caseResult = executeSingleCase(
						mode, schemaSql, query, tc, effectiveTimeoutMs, effectiveMaxRows, effectiveMaxOutputBytes
				);
				results.add(caseResult);
				if (caseResult.truncated()) {
					anyTruncated = true;
				}
				if (caseResult.status() != SqlRunnerExecutionStatus.SUCCEEDED) {
					overallStatus = caseResult.status();
					overallCode = caseResult.errorCode();
					overallMessage = caseResult.errorMessage();
					break;
				}
			}

			long totalMs = Math.max(0L, System.currentTimeMillis() - totalStart);
			return new SqlRunnerExecuteResponse(
					correlationId, overallStatus, results, totalMs, anyTruncated, overallCode, overallMessage
			);
		} finally {
			concurrencyPermits.release();
		}
	}

	private SqlRunnerTestCaseResult executeSingleCase(
			SqlChallengeMode mode,
			String schemaSql,
			String query,
			SqlRunnerTestCasePayload tc,
			int timeoutMs,
			int maxRows,
			int maxOutputBytes
	) {
		String executionId = UUID.randomUUID().toString();
		AtomicReference<SandboxHandle> handleRef = new AtomicReference<>();
		long startMs = System.currentTimeMillis();
		Future<SandboxQueryResult> future = null;
		boolean timedOut = false;

		try {
			long watchdogMs = Math.min(properties.getWatchdogTimeoutMs(), Math.max(timeoutMs + 1_000L, timeoutMs));
			future = boundedExecutor.submit(() -> {
				SandboxHandle created = sandboxExecutor.provision(executionId, mode);
				handleRef.set(created);
				orphanReaper.register(created);
				sandboxExecutor.loadSchemaAndDataset(created, schemaSql, tc.seedSql());
				return sandboxExecutor.executeQuery(
						created, query, tc.verificationQuery(), mode, timeoutMs, maxRows
				);
			});

			SandboxQueryResult queryResult = future.get(watchdogMs, TimeUnit.MILLISECONDS);
			long elapsedMs = Math.max(0L, System.currentTimeMillis() - startMs);

			if (queryResult.rowLimitExceeded() || queryResult.rows().size() > maxRows) {
				return new SqlRunnerTestCaseResult(
						tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.ROW_LIMIT_EXCEEDED,
						queryResult.columns(), List.of(), elapsedMs, true,
						"ROW_LIMIT_EXCEEDED", "Query result exceeded the maximum limit of " + maxRows + " rows."
				);
			}

			byte[] serialized = objectMapper.writeValueAsBytes(queryResult.rows());
			if (serialized.length > maxOutputBytes) {
				return new SqlRunnerTestCaseResult(
						tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.OUTPUT_LIMIT_EXCEEDED,
						queryResult.columns(), List.of(), elapsedMs, true,
						"OUTPUT_LIMIT_EXCEEDED", "Query output exceeded the maximum limit of " + maxOutputBytes + " bytes."
				);
			}

			return new SqlRunnerTestCaseResult(
					tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.SUCCEEDED,
					queryResult.columns(), queryResult.rows(), elapsedMs, false, null, null
			);
		} catch (TimeoutException ex) {
			timedOut = true;
			future.cancel(true);
			long elapsedMs = Math.max(0L, System.currentTimeMillis() - startMs);
			return new SqlRunnerTestCaseResult(
					tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.TIME_LIMIT_EXCEEDED,
					List.of(), List.of(), elapsedMs, false,
					"TIME_LIMIT_EXCEEDED", "Query exceeded the maximum execution time limit."
			);
		} catch (SandboxUnavailableException ex) {
			throw ex;
		} catch (ExecutionException ex) {
			if (ex.getCause() instanceof SandboxUnavailableException unavailable) {
				throw unavailable;
			}
			Throwable cause = ex.getCause() != null ? ex.getCause() : ex;
			long elapsedMs = Math.max(0L, System.currentTimeMillis() - startMs);
			String safeMsg = SqlErrorSanitizer.sanitize(cause.getMessage(), "SQL execution failed.");
			return new SqlRunnerTestCaseResult(
					tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.SQL_ERROR,
					List.of(), List.of(), elapsedMs, false, "SQL_ERROR", safeMsg
			);
		} catch (Exception ex) {
			long elapsedMs = Math.max(0L, System.currentTimeMillis() - startMs);
			String safeMsg = SqlErrorSanitizer.sanitize(ex.getMessage(), "SQL execution failed.");
			return new SqlRunnerTestCaseResult(
					tc.testCaseId(), tc.orderIndex(), SqlRunnerExecutionStatus.SQL_ERROR,
					List.of(), List.of(), elapsedMs, false, "SQL_ERROR", safeMsg
			);
		} finally {
			SandboxHandle handle = handleRef.get();
			if (handle != null) {
				if (timedOut) {
					try {
						sandboxExecutor.terminate(handle);
					} catch (Exception ex) {
						log.warn("Failed to terminate timed-out execution {}", executionId);
					}
				}
				try {
					sandboxExecutor.cleanup(handle);
					orphanReaper.unregister(executionId);
				} catch (Exception ex) {
					// Leave registered for the 60-second orphan reaper sweep; never leak details or block permit release.
					log.warn("Sandbox cleanup failed for execution {}; retained for orphan reaper", executionId);
				}
			}
		}
	}

	@PreDestroy
	public void shutdown() {
		boundedExecutor.shutdownNow();
	}
}
