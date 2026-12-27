# CodeArena SQL Runner Service (`sql-runner`)

Standalone Java 21 Spring Boot service foundation for **Stage 19.2B**.

> **Status:** Foundation only — **no real MySQL sandbox is connected yet**. The default production executor (`UnavailableSqlSandboxExecutor`) **fails closed** with HTTP `503 Service Unavailable`. It never executes student SQL and never returns fake successful results.

## Project Structure
- `config/SqlRunnerProperties` — server-side resource ceilings (`2,000 ms`, `500` rows, `256 KB`, `2` concurrent default).
- `security/InternalTokenAuthFilter` — protects all `/internal/sql/**` endpoints (including `/health`) via `X-Sql-Runner-Token` using constant-time `MessageDigest.isEqual`. Fails closed (`503`) if `SQL_RUNNER_INTERNAL_TOKEN` is unset.
- `contract/` — strongly typed request/response DTOs matching Stage 19.2A.1.
- `sandbox/` — `SqlSandboxExecutor` & `OrphanSandboxReaper` abstractions plus fail-closed defaults (`UnavailableSqlSandboxExecutor`, `NoOpOrphanSandboxReaper`).
- `service/` — `SqlExecutionOrchestrator` (bounded semaphore, bounded worker pool, watchdog timeout, output byte limit, cleanup safety) and `SqlErrorSanitizer`.
- `controller/` — `InternalSqlRunnerController` & safe `RunnerExceptionHandler`.

## Environment Variables (No Actual Secrets Committed)
| Variable | Default | Description |
|---|---|---|
| `PORT` | `8081` | Internal HTTP listen port (never expose publicly). |
| `SQL_RUNNER_INTERNAL_TOKEN` | *(empty — fails closed)* | High-entropy shared secret sent by `codearena-backend` in `X-Sql-Runner-Token`. |
| `SQL_RUNNER_DML_ENABLED` | `false` | Keeps `DML` mode rejected until explicitly approved after security testing. |
| `SQL_RUNNER_MAX_CONCURRENCY` | `2` | Max concurrent executions (hard ceiling `8`). |
| `SQL_RUNNER_MAX_EXECUTION_MS` | `2000` | Query execution timeout cap (hard ceiling `2000`). |
| `SQL_RUNNER_WATCHDOG_TIMEOUT_MS` | `3000` | Hard watchdog abort timeout (hard ceiling `3000`). |
| `SQL_RUNNER_MAX_ROWS` | `500` | Max returned rows (hard ceiling `500`). |
| `SQL_RUNNER_MAX_OUTPUT_BYTES` | `262144` | Max serialized JSON output size (hard ceiling `262144`). |
| `SQL_RUNNER_REAPER_INTERVAL_MS` | `60000` | Orphan sandbox sweep interval contract. |
| `SQL_RUNNER_REAPER_MAX_AGE_MS` | `60000` | Max orphan age before reaper drops leaked resources. |

## Internal API Endpoints
All endpoints require `X-Sql-Runner-Token`.
- `POST /internal/sql/execute` — executes a validated `SqlRunnerExecuteRequest` (`503` while sandbox unavailable, `429` when capacity exhausted).
- `POST /internal/sql/validate` — validates an admin reference solution (`503` while sandbox unavailable).
- `GET /internal/sql/health` — returns `{ status, availableSlots, maxConcurrency }` (`DOWN` while sandbox unavailable).

## Running Tests Locally (No Docker / No MySQL Required)
From `sql-runner/` on Windows PowerShell:
```powershell
..\backend\mvnw.cmd -f pom.xml test -B
```

## Remote Linux Deployment Prerequisites (Future Stage 19.2C/19.2D)
- Dedicated Linux server (minimum 2 vCPU / 2 GB RAM) with Docker Engine + Compose.
- Private Docker networks (`sandbox-internal` with `internal: true`, `backend-to-runner`).
- Isolated `mysql-sandbox` (MySQL 8.0, no public port `3306`, `tmpfs` storage, `local_infile=0`, `secure_file_priv=""`).
- Firewall allowing ingress to `sql-runner` only from `codearena-backend` over TLS/WireGuard.
- **Zero** TiDB, JWT, or OnlineCompiler credentials supplied to `sql-runner`.
