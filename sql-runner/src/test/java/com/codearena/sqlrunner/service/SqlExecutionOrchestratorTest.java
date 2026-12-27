package com.codearena.sqlrunner.service;

import com.codearena.sqlrunner.config.SqlRunnerProperties;
import com.codearena.sqlrunner.contract.SqlChallengeMode;
import com.codearena.sqlrunner.contract.SqlRunnerColumn;
import com.codearena.sqlrunner.contract.SqlRunnerExecuteRequest;
import com.codearena.sqlrunner.contract.SqlRunnerExecuteResponse;
import com.codearena.sqlrunner.contract.SqlRunnerExecutionStatus;
import com.codearena.sqlrunner.contract.SqlRunnerTestCasePayload;
import com.codearena.sqlrunner.sandbox.NoOpOrphanSandboxReaper;
import com.codearena.sqlrunner.sandbox.OrphanSandboxReaper;
import com.codearena.sqlrunner.sandbox.SandboxHandle;
import com.codearena.sqlrunner.sandbox.SandboxUnavailableException;
import com.codearena.sqlrunner.sandbox.SqlSandboxExecutor;
import com.codearena.sqlrunner.sandbox.UnavailableSqlSandboxExecutor;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SqlExecutionOrchestratorTest {

	private final ObjectMapper mapper = new ObjectMapper();

	private SqlRunnerExecuteRequest validRequest(SqlChallengeMode mode, int maxExecutionMs, int maxRows, int maxOutputBytes) {
		return new SqlRunnerExecuteRequest(
				"corr-1", "select-all", mode, "SELECT id FROM t;",
				"CREATE TABLE t(id INT);", maxExecutionMs, maxRows, maxOutputBytes,
				List.of(new SqlRunnerTestCasePayload(1L, 0, "INSERT INTO t VALUES (1);", null))
		);
	}

	@Test
	void defaultUnavailableExecutorFailsClosedAndReleasesPermit() {
		SqlRunnerProperties props = new SqlRunnerProperties();
		SqlExecutionOrchestrator orchestrator = new SqlExecutionOrchestrator(
				props, new UnavailableSqlSandboxExecutor(), new NoOpOrphanSandboxReaper(), mapper
		);

		assertThatThrownBy(() -> orchestrator.execute(validRequest(SqlChallengeMode.QUERY, 2000, 500, 262144)))
				.isInstanceOf(SandboxUnavailableException.class);
		assertThat(orchestrator.getHealth().status()).isEqualTo("DOWN");
		assertThat(orchestrator.getHealth().availableSlots()).isEqualTo(2);
		orchestrator.shutdown();
	}

	@Test
	void rejectsDmlModeWhileDisabledAndEnforcesContractBoundaries() {
		SqlRunnerProperties props = new SqlRunnerProperties();
		SqlExecutionOrchestrator orchestrator = new SqlExecutionOrchestrator(
				props, new UnavailableSqlSandboxExecutor(), new NoOpOrphanSandboxReaper(), mapper
		);

		assertThatThrownBy(() -> orchestrator.execute(validRequest(SqlChallengeMode.DML, 2000, 500, 262144)))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("DML");

		assertThatThrownBy(() -> validRequest(SqlChallengeMode.QUERY, 2001, 500, 262144))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> validRequest(SqlChallengeMode.QUERY, 2000, 501, 262144))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> validRequest(SqlChallengeMode.QUERY, 2000, 500, 262145))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new SqlRunnerExecuteRequest(
				"c1", "s", SqlChallengeMode.QUERY, "q".repeat(16_385), "CREATE TABLE t(id INT);",
				2000, 500, 262144, List.of(new SqlRunnerTestCasePayload(1L, 0, "INSERT INTO t VALUES (1);", null))
		)).isInstanceOf(IllegalArgumentException.class);

		orchestrator.shutdown();
	}

	@Test
	void enforcesConcurrencyLimitAndReleasesPermitsAfterExecution() throws Exception {
		SqlRunnerProperties props = new SqlRunnerProperties();
		props.setMaxConcurrency(2);
		CountDownLatch entered = new CountDownLatch(2);
		CountDownLatch release = new CountDownLatch(1);

		SqlSandboxExecutor blockingFake = new TestFakeSandbox() {
			@Override
			public SandboxQueryResult executeQuery(
					SandboxHandle handle, String query, String vq, SqlChallengeMode mode, int timeoutMs, int maxRows
			) {
				entered.countDown();
				try {
					release.await(5, TimeUnit.SECONDS);
				} catch (InterruptedException e) {
					Thread.currentThread().interrupt();
				}
				return new SandboxQueryResult(List.of(new SqlRunnerColumn("id", "INT", false)), List.of(List.of(1)), 5, false);
			}
		};

		SqlExecutionOrchestrator orchestrator = new SqlExecutionOrchestrator(
				props, blockingFake, new NoOpOrphanSandboxReaper(), mapper
		);
		ExecutorService pool = Executors.newFixedThreadPool(3);
		try {
			Future<SqlRunnerExecuteResponse> f1 = pool.submit(() -> orchestrator.execute(validRequest(SqlChallengeMode.QUERY, 2000, 500, 262144)));
			Future<SqlRunnerExecuteResponse> f2 = pool.submit(() -> orchestrator.execute(validRequest(SqlChallengeMode.QUERY, 2000, 500, 262144)));
			assertThat(entered.await(3, TimeUnit.SECONDS)).isTrue();

			// Third concurrent request must be rejected immediately with capacity exhausted.
			assertThatThrownBy(() -> orchestrator.execute(validRequest(SqlChallengeMode.QUERY, 2000, 500, 262144)))
					.isInstanceOf(RunnerCapacityExhaustedException.class);

			release.countDown();
			assertThat(f1.get(5, TimeUnit.SECONDS).status()).isEqualTo(SqlRunnerExecutionStatus.SUCCEEDED);
			assertThat(f2.get(5, TimeUnit.SECONDS).status()).isEqualTo(SqlRunnerExecutionStatus.SUCCEEDED);
			assertThat(orchestrator.getHealth().availableSlots()).isEqualTo(2);
		} finally {
			release.countDown();
			pool.shutdownNow();
			orchestrator.shutdown();
		}
	}

	@Test
	void timeoutTriggersTerminateCleanupAndReleasesPermit() {
		SqlRunnerProperties props = new SqlRunnerProperties();
		props.setWatchdogTimeoutMs(500);
		AtomicInteger terminated = new AtomicInteger();
		AtomicInteger cleaned = new AtomicInteger();

		SqlSandboxExecutor slowFake = new TestFakeSandbox() {
			@Override
			public SandboxQueryResult executeQuery(
					SandboxHandle handle, String query, String vq, SqlChallengeMode mode, int timeoutMs, int maxRows
			) {
				try {
					Thread.sleep(3000);
				} catch (InterruptedException e) {
					Thread.currentThread().interrupt();
				}
				return new SandboxQueryResult(List.of(), List.of(), 3000, false);
			}

			@Override
			public void terminate(SandboxHandle handle) {
				terminated.incrementAndGet();
			}

			@Override
			public void cleanup(SandboxHandle handle) {
				cleaned.incrementAndGet();
			}
		};

		SqlExecutionOrchestrator orchestrator = new SqlExecutionOrchestrator(
				props, slowFake, new NoOpOrphanSandboxReaper(), mapper
		);
		SqlRunnerExecuteResponse res = orchestrator.execute(validRequest(SqlChallengeMode.QUERY, 100, 500, 262144));
		assertThat(res.status()).isEqualTo(SqlRunnerExecutionStatus.TIME_LIMIT_EXCEEDED);
		assertThat(terminated.get()).isEqualTo(1);
		assertThat(cleaned.get()).isEqualTo(1);
		assertThat(orchestrator.getHealth().availableSlots()).isEqualTo(2);
		orchestrator.shutdown();
	}

	@Test
	void cleanupFailureKeepsHandleRegisteredForOrphanReaperAndReleasesPermit() {
		SqlRunnerProperties props = new SqlRunnerProperties();
		Set<String> registered = ConcurrentHashMap.newKeySet();
		OrphanSandboxReaper reaper = new OrphanSandboxReaper() {
			@Override
			public void register(SandboxHandle handle) {
				registered.add(handle.executionId());
			}

			@Override
			public void unregister(String executionId) {
				registered.remove(executionId);
			}

			@Override
			public int sweepExpired(Duration maxAge) {
				return 0;
			}
		};

		SqlSandboxExecutor failingCleanupFake = new TestFakeSandbox() {
			@Override
			public void cleanup(SandboxHandle handle) {
				throw new RuntimeException("Simulated cleanup drop failure");
			}
		};

		SqlExecutionOrchestrator orchestrator = new SqlExecutionOrchestrator(props, failingCleanupFake, reaper, mapper);
		SqlRunnerExecuteResponse res = orchestrator.execute(validRequest(SqlChallengeMode.QUERY, 2000, 500, 262144));
		assertThat(res.status()).isEqualTo(SqlRunnerExecutionStatus.SUCCEEDED);
		assertThat(registered).hasSize(1);
		assertThat(orchestrator.getHealth().availableSlots()).isEqualTo(2);
		orchestrator.shutdown();
	}

	@Test
	void enforcesOutputByteLimitAndSanitizesSqlErrors() {
		SqlRunnerProperties props = new SqlRunnerProperties();
		SqlSandboxExecutor hugeOutputFake = new TestFakeSandbox() {
			@Override
			public SandboxQueryResult executeQuery(
					SandboxHandle handle, String query, String vq, SqlChallengeMode mode, int timeoutMs, int maxRows
			) {
				return new SandboxQueryResult(
						List.of(new SqlRunnerColumn("payload", "TEXT", false)),
						List.of(List.of("x".repeat(2048))),
						10,
						false
				);
			}
		};

		SqlExecutionOrchestrator orchestrator = new SqlExecutionOrchestrator(
				props, hugeOutputFake, new NoOpOrphanSandboxReaper(), mapper
		);
		SqlRunnerExecuteResponse res = orchestrator.execute(validRequest(SqlChallengeMode.QUERY, 2000, 500, 1024));
		assertThat(res.status()).isEqualTo(SqlRunnerExecutionStatus.OUTPUT_LIMIT_EXCEEDED);
		assertThat(res.truncated()).isTrue();
		orchestrator.shutdown();

		String sanitized = SqlErrorSanitizer.sanitize(
				"Access denied for user u_abc123 to database sbx_deadbeef on jdbc:mysql://10.0.0.5:3306/sbx_deadbeef",
				"Error"
		);
		assertThat(sanitized)
				.doesNotContain("u_abc123")
				.doesNotContain("sbx_deadbeef")
				.doesNotContain("10.0.0.5")
				.doesNotContain("jdbc:mysql");
	}

	private static class TestFakeSandbox implements SqlSandboxExecutor {
		@Override
		public boolean isAvailable() {
			return true;
		}

		@Override
		public SandboxHandle provision(String executionId, SqlChallengeMode mode) {
			return new SandboxHandle(executionId, "sbx_" + executionId.replace("-", ""), "u_test", Instant.now());
		}

		@Override
		public void loadSchemaAndDataset(SandboxHandle handle, String schemaSql, String seedSql) {
		}

		@Override
		public SandboxQueryResult executeQuery(
				SandboxHandle handle, String query, String verificationQuery, SqlChallengeMode mode, int timeoutMs, int maxRows
		) {
			return new SandboxQueryResult(List.of(new SqlRunnerColumn("id", "INT", false)), List.of(List.of(1)), 5, false);
		}

		@Override
		public void terminate(SandboxHandle handle) {
		}

		@Override
		public void cleanup(SandboxHandle handle) {
		}
	}
}
