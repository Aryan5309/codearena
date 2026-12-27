# CodeArena — Stage 19.2 (Revised): Remote Isolated SQL Runner Architecture

> **Status:** Revised Architecture & Plan Only — **NOT IMPLEMENTED**
> **Approved Decision:** **No Docker Desktop, WSL2, or local MySQL sandbox** will be installed on the developer's Windows laptop. All Docker/sandbox infrastructure will live on a **separate remote Linux server** (not yet purchased or provisioned).
> **Rollout Policy:** **`QUERY` mode (read-only `SELECT`) ships first.** **`DML` mode stays disabled initially.**
> **Baseline:** Stage 19.1 complete (`164/164` backend tests passing on H2; `V13__sql_challenge_foundation.sql` validated on H2 only, not live TiDB)
> **Safety Flags:** `SQL_RUNNER_ENABLED=false`, `JUDGE0_ENABLED=false`, `EXECUTION_QUEUE_WORKER_ENABLED=false`

---

## 1. Environment Split: Laptop vs. Remote Server vs. Public Platform

| Zone | Hosts / Tools | Responsibilities | Does **NOT** Run / Hold |
|---|---|---|---|
| **Developer Windows Laptop** | Java 21, Maven, Node/Vite, React 19, Git, IDE | Spring Boot dev, React UI dev, H2 tests, MockMvc/API tests, mock `SqlRunnerClient` tests, `SqlResultComparator` fixtures, Git management | Docker Desktop, WSL2, MySQL sandbox server, real student SQL execution, live sandbox admin credentials |
| **Public CodeArena Platform** | React SPA (browser) + **Service A: `codearena-backend`** + TiDB Cloud Serverless | Public web UX (zero student installs), JWT auth, Bucket4j rate limits, challenge metadata, submission history, `sqlXp`, orchestration | Direct student SQL execution, `mysql-sandbox` admin credentials, container runtime |
| **Remote Linux Server** *(future, not provisioned)* | Docker Engine + Compose, **Service B: `sql-runner`**, **Service C: `mysql-sandbox`** (MySQL 8.0) | Isolated ephemeral `sbx_<uuid>` DB + `u_<short_uuid>` user per execution, timeouts, row/byte caps, cleanup/reaper, S1–S16 security verification | Platform TiDB credentials, `JWT_SECRET`, refresh cookies, OnlineCompiler API key, public MySQL port `3306` |

### 1.1 Environment Progression
1. **Local Development (Windows Laptop):** Build backend contracts, parser, rate limits, mock runner, standalone `sql-runner` code, and React UI — verified strictly with unit, MockMvc, H2, and fake-runner tests (`SQL_RUNNER_ENABLED=false`).
2. **Remote Testing (Future Staging Linux Server):** Install Docker Engine + Compose, deploy Services B & C on private Docker networks, point staging backend to `sql-runner` over private/TLS-authenticated link, run real **S1–S16** sandbox security matrix.
3. **Production Hosting (Future, Explicit Approval Required):** Public CodeArena frontend/backend connects to hardened remote `sql-runner` over private network or mTLS/WireGuard + constant-time `SQL_RUNNER_INTERNAL_TOKEN`, keeping `QUERY` mode first and rollback via `SQL_RUNNER_ENABLED=false`.

---

## 2. Revised Architecture Diagram

```mermaid
flowchart TB
    subgraph DevLaptop["Developer Windows Laptop (NO Docker / NO WSL2)"]
        Dev["Java 21 + Spring Boot + React/Vite\nH2 Tests + MockMvc + MockSqlRunnerClient\n(SQL_RUNNER_ENABLED=false)"]
    end

    subgraph PublicZone["Public CodeArena Platform"]
        Browser["Student / Admin Browser\n(Zero Installs, Zero Runner Creds)"]
        Backend["Service A: codearena-backend\n(Spring Boot 3.5 + JWT + RateLimitFilter)\nSqlChallengeService + SqlResultComparator\n+ SqlSubmissionPersistenceService"]
        TiDB["TiDB Cloud Serverless\nsql_challenges, sql_test_cases,\nsql_submissions, user_sql_solves, users"]
    end

    subgraph RemoteLinux["Future Remote Linux Server (Docker Engine + Compose)"]
        FW["Host Firewall (UFW / Security Group)\nDENY 3306 Public | ALLOW 443/8443 Backend IP Only"]
        subgraph RunnerNet["Private Bridge: backend-to-runner"]
            Runner["Service B: sql-runner (Java 21)\nConstant-Time Auth + Semaphore(2)\nNon-root + Read-only Rootfs + Orphan Reaper"]
        end
        subgraph SandboxNet["Isolated Bridge: sandbox-internal (internal: true, NO Egress)"]
            MySQL["Service C: mysql-sandbox (MySQL 8.0)\nNO Host Port | tmpfs 256MB\nCPU 1.0 | RAM 512MB | local_infile=0"]
            Ephemeral["Per-Execution Ephemeral Sandbox\nDB: sbx_uuid | User: u_short_uuid\nAlways Dropped in finally"]
        end
    end

    Dev -.->|"Offline Tests Only\n(Fake Sandbox Responses)"| Backend
    Browser -->|"HTTPS + Bearer JWT"| Backend
    Backend <-->|"Short Read/Write Tx\n(HikariCP released pre-call)"| TiDB
    Backend -->|"Private HTTPS / WireGuard\nX-Sql-Runner-Token"| FW
    FW --> Runner
    Runner -->|"Sandbox Admin Conn\n(Setup / KILL / Drop ONLY)"| MySQL
    MySQL --- Ephemeral
    Runner -->|"Low-Priv Single-Use Conn\n(u_short_uuid: SELECT only)"| Ephemeral
```

---

## 3. Audit Findings Status (Stage 19.1 → 19.2 Revised Plan)

| ID | Severity | Finding | Revised Stage 19.2 Action |
|---|---|---|---|
| **G1** | High | `RateLimitFilter.java` (lines 29–30) does not rate-limit `/api/sql/challenges/*/run` or `/submit`. | **Planned in 19.2E:** Add `SQL_RUN` (`10/min/user`) and `SQL_SUBMIT` (`5/min/user`) Bucket4j policies + per-user in-flight guard. |
| **G2** | Medium | `SqlResultComparator` needs typed `SqlResultSet`; `expected_result_json` is a JSON string. | **Planned in 19.2E:** Implement strict typed `SqlExpectedResultParser` with unit tests for nulls, decimals, booleans, strings, dates, and malformed JSON. |
| **G3** | ~~Medium~~ | `docker` CLI not installed on developer Windows laptop. | **Resolved (Intentionally Unnecessary):** Under the approved remote Linux architecture, local Docker/WSL2 installation is **not required**. Remote Docker Engine is provisioned only on the future Linux server (19.2C). |
| **G4** | Medium | `SqlChallengeService.getMySubmissions()` calls `requirePublishedChallenge(slug)`, hiding past submissions if an admin later unpublishes a challenge. | **Planned in 19.2E:** Look up challenge by slug regardless of publication state for **owner-only** submission history reads (while keeping `run`/`submit`/detail gated on published status). |
| **G5** | Low | `AdminSqlChallengeController` lacks `/validate` reference-solution dry-run endpoint. | **Planned in 19.2E:** Add `POST /api/admin/sql/challenges/{id}/validate` calling `SqlRunnerClient` (returns `503` when `SQL_RUNNER_ENABLED=false`). |

---

## 4. Docker-Free Developer & Testing Workflow

The developer builds and verifies almost the entire stack locally on Windows using **Java 21, Spring Boot, H2, MockMvc, and fake runner responses**:

### 4.1 What **Can** Be Verified Locally (No Docker)
- **Runner contract & DTO validation:** request size caps (`<= 16 KB`), batch limits (`<= 20` cases), mode enum validation (`QUERY` accepted, `DML` rejected while disabled).
- **Internal auth logic:** missing token, wrong token, constant-time `MessageDigest.isEqual` check.
- **Error sanitization:** regex stripping `sbx_<uuid>`, `u_<uuid>`, hostnames, JDBC URLs, and driver stack traces.
- **Concurrency & watchdog unit tests:** semaphore cap (`2` permits → `429` overflow), timeout/abort path calling cleanup hook, reaper sweep logic using fake JDBC/registry stubs.
- **Backend integration (with `MockSqlRunnerClient`):**
  - Short read-only TiDB/H2 tx released before calling `SqlRunnerClient`.
  - `SqlExpectedResultParser` + `SqlResultComparator` end-to-end grading (`ACCEPTED`, `WRONG_ANSWER`, `SQL_ERROR`, `TIME_LIMIT_EXCEEDED`, `OUTPUT_LIMIT_EXCEEDED`, duplicate rows, `NULL` vs `""`).
  - `SqlSubmissionPersistenceService` first-solve XP, duplicate `0 XP`, failed `0 XP`, `sqlXp`/`codingXp`/`mcqXp` isolation.
  - Hidden test confidentiality (`seedSql`, `verificationQuery`, hidden expected rows absent from student responses).
  - `RateLimitFilter` SQL bucket tests (`429` + `Retry-After`).
  - `G4` ownership-scoped history after unpublishing & `G5` admin `/validate` auth (`403` student, `200`/`503` admin).
  - Disabled flag safety (`SQL_RUNNER_ENABLED=false` → `503`).

### 4.2 What Mock Tests **Cannot** Prove (Requires Real Remote MySQL 8.0)
- Real MySQL 8.0 protocol parsing, `allowMultiQueries=false`, and syntax/dialect behavior (CTEs, window functions, `STRICT_TRANS_TABLES`).
- Actual MySQL `GRANT`/`REVOKE` enforcement blocking `DROP`, `ALTER`, `INSERT`/`UPDATE`/`DELETE`, `mysql.user`, and `information_schema` escapes.
- Real `--local-infile=0`, `--secure-file-priv=""`, and container filesystem isolation.
- Actual `--max_execution_time=2000`, `KILL <connection_id>`, and `--cte_max_recursion_depth=100` termination under CPU/RAM load.
- Real Docker `internal: true` network isolation, egress blocking, and `tmpfs` exhaustion behavior.
- Real MySQL `SHOW PROCESSLIST` / `information_schema.SCHEMATA` / `mysql.user` cleanup verification after crashes or timeouts.

> **Hard Rule:** **Never** claim sandbox isolation is proven by mock tests. `SQL_RUNNER_ENABLED` must stay `false` in production until **all remote S1–S16 tests pass** on the real Linux server.

---

## 5. Remote Deployment Architecture (3-Service Design)

### 5.1 Service Responsibilities
- **Service A — `codearena-backend` (existing):** Existing Spring Boot app connected to TiDB Cloud. Calls `sql-runner` over private HTTPS/WireGuard with `X-Sql-Runner-Token`. Never runs student SQL, never knows `mysql-sandbox` admin password.
- **Service B — `sql-runner` (new standalone Java 21 service):** No TiDB deps, no JPA/Flyway, no OnlineCompiler keys, no outbound internet client. Exposes `/internal/v1/execute` and minimal `/internal/v1/health` (`{ "status": "UP", "availableSlots": N }`).
- **Service C — `mysql-sandbox` (MySQL 8.0 container):** No published host port `3306`, ephemeral `tmpfs` storage (`256 MB`), `local_infile=0`, `secure_file_priv=""`, `max_execution_time=2000`, `cte_max_recursion_depth=100`, `max_connections=40`.

### 5.2 Network & Firewall Boundaries
- **Public ingress:** Only `codearena-backend` (HTTPS `443`) is reachable by student browsers.
- **Backend ↔ Remote Runner link:** Private VPC peering / WireGuard tunnel / TLS reverse proxy restricted by firewall allowlist to **`codearena-backend`'s egress IP only** + mandatory constant-time `X-Sql-Runner-Token` header.
- **Remote Linux host firewall (`UFW` / cloud security group):**
  - Deny all inbound except SSH (key-only, restricted IP) and runner ingress port (`443`/`8443` from backend IP only).
  - Never expose port `3306` (`mysql-sandbox`) or unencrypted `8081` (`sql-runner`) publicly.
- **Docker networks:**
  - `sandbox-internal`: `driver: bridge`, **`internal: true`** (zero internet egress, zero route to TiDB or cloud metadata `169.254.169.254`).
  - `backend-to-runner`: dedicated private bridge connecting only the TLS ingress/proxy to `sql-runner`.

### 5.3 Remote Server Baseline Requirements (Not Provisioned Yet)
- **OS:** Ubuntu 24.04 LTS (or Debian 12), x86_64 or arm64, minimal attack surface, automatic security updates.
- **Compute:** Minimum **2 vCPU / 2 GB RAM / 20 GB SSD** (leaves headroom above `mysql-sandbox` 512 MB + `sql-runner` 384 MB + OS + Docker + future concurrency bump).
- **Software (remote server ONLY):** Docker Engine + Docker Compose plugin, UFW firewall, optional Caddy/Nginx TLS terminator or WireGuard.
- **Secret management:** External Docker secret files (chmod `600`, root-owned, never in Git) or cloud secret manager for `mysql_sandbox_root_password` and `sql_runner_internal_token`.

---

## 6. Security Requirements & Limits

- **Mode rollout:** **`QUERY` mode (read-only `SELECT`) enabled first.** **`DML` mode rejected (`400`/`503`) by both backend and `sql-runner`** until explicitly enabled after security sign-off.
- **Primary access control:** MySQL least-privilege grants (`SELECT` only on `sbx_<uuid>.*` for `QUERY` mode) + `allowMultiQueries=false` — **never** keyword blacklists alone.
- **Server-side resource limits:**
  - Query timeout: **`2,000 ms`** (`max_execution_time=2000` + JDBC `setQueryTimeout(2)`).
  - Hard watchdog abort: **`3,000 ms`** issuing `KILL <connection_id>` via admin connection.
  - Max returned rows: **`500`** (fetch `501` to detect truncation).
  - Max serialized output: **`256 KB`** (`4 KB` per cell cap).
  - Max recursive CTE depth: **`100`**.
  - Max concurrent executions: **`2` initially** (semaphore; overflow returns `429` + `Retry-After`).
  - Max query text: **`16 KB`**; max test cases per submit: **`20`**.
- **Resource exhaustion & abandoned executions:**
  - Dedicated Bucket4j policies (`sql_run`: `10/min/user`, `sql_submit`: `5/min/user`) + per-user in-flight guard (`1` active execution/user).
  - HTTP client disconnect cancels watchdog/execution cleanly; `finally` kills active query, drops `u_<short_uuid>`, and drops `sbx_<uuid>`.
  - Background **orphan reaper** sweeps every `60s` dropping any `sbx_*` database or `u_*` user older than `60s` (catches crashes/killed requests).
  - Periodic scheduled `mysql-sandbox` container recycle resets memory/tmpfs state.

---

## 7. Security Verification Matrix (S1–S16)

| # | Test Case | Expected Result | Mock / Local Check (19.2A/B) | Real Remote MySQL Check (19.2D) |
|---|---|---|---|---|
| **S1** | Unauthorized runner request | `401` | ✅ Unit/MockMvc | ✅ Zero `sbx_*`/`u_*` created |
| **S2** | Constant-time token check | `MessageDigest.isEqual` rejection | ✅ Unit test | ✅ Code/config review |
| **S3** | Cross-challenge DB access | Access denied | — | ✅ Concurrent canary table unseen |
| **S4** | Cross-user DB access | Isolated per execution | — | ✅ Concurrent users cannot read each other |
| **S5** | Unauthorized DDL (`CREATE`/`ALTER`/`DROP`) | `SQL_ERROR` | — | ✅ `information_schema.TABLES` unchanged |
| **S6** | Unauthorized DML in `QUERY` mode | `SQL_ERROR` | Mode guard test | ✅ Table checksum unchanged via admin conn |
| **S7** | Destructive stacked query (`; DROP TABLE`) | Protocol rejection | — | ✅ `allowMultiQueries=false`, table intact |
| **S8** | File ops (`LOAD_FILE`, `INTO OUTFILE`, `LOCAL INFILE`) | Denied / `NULL` | — | ✅ Container `/tmp` clean; flags verified |
| **S9** | Infinite / `SLEEP(10)` / `BENCHMARK` | `TIME_LIMIT_EXCEEDED` (~2–3s) | Watchdog stub test | ✅ `SHOW PROCESSLIST` empty after abort |
| **S10** | Recursive CTE abuse | `SQL_ERROR` at depth `100` | — | ✅ Container healthy post-query |
| **S11** | Row (`500`) & output (`256 KB`) limits | Truncated / `OUTPUT_LIMIT_EXCEEDED` | Unit truncation test | ✅ JSON bytes `<= 256 KB`, flat heap |
| **S12** | Concurrent cap (`2` permits) | Max `2` active; overflow `429` | Semaphore unit test | ✅ `SHOW PROCESSLIST` peak `<= 2` |
| **S13** | Cleanup after success | `sbx_*` & `u_*` gone | Registry stub test | ✅ `SCHEMATA` & `mysql.user` clean |
| **S14** | Cleanup after failure / timeout | `sbx_*` & `u_*` gone | Registry/reaper test | ✅ Zero orphans after error/timeout |
| **S15** | Hidden test protection | Pass counts only; zero hidden data | ✅ MockMvc/Service test | ✅ Canary strings absent in HTTP response |
| **S16** | Container network isolation | No TiDB / internet / `169.254.169.254` | — | ✅ `docker exec` socket probe blocked |

---

## 8. Revised Implementation Phases

| Phase | Environment | Scope & Exit Criteria |
|---|---|---|
| **19.2A — Runner Contracts & Mock Tests** | Windows Laptop | Define runner request/response DTOs, `SqlRunnerClient` interface, `MockSqlRunnerClient` test double, and backend contract tests (no Docker). |
| **19.2B — Standalone `sql-runner` Service** | Windows Laptop | Implement separate Java 21 `sql-runner` module: request validation, `DML` feature-off guard, constant-time token auth, dual-JDBC lifecycle, watchdog `KILL`, orphan reaper, error sanitizer, bounded semaphore, unit tests. |
| **19.2C — Remote Sandbox Infrastructure** | Remote Linux Server *(future)* | Document/prepare `sql-sandbox/docker-compose.yml` (MySQL 8.0, `internal: true`, `tmpfs`, resource caps, secret files, UFW/TLS notes). Provision Linux server only when approved. |
| **19.2D — Real Sandbox Security Verification** | Remote Linux Server *(future)* | Execute full **S1–S16** matrix verifying actual MySQL grants, `PROCESSLIST`, filesystem, egress blocking, concurrency, and orphan cleanup. |
| **19.2E — CodeArena Backend Integration** | Windows Laptop | Wire `SqlRunnerClientConfig` (conditional), `SqlRunnerClient` HTTP impl, `SqlExpectedResultParser` (**G2**), `RateLimitFilter` SQL policies (**G1**), owner submission history on unpublished challenges (**G4**), admin `/validate` (**G5**). Keep `SQL_RUNNER_ENABLED=false`. |
| **19.2F — Controlled Smoke Testing** | Staging Only | Test against remote staging runner only after **S1–S16** pass and `V13` is audited on staging TiDB. **No production rollout without explicit approval.** |

---

## 9. Remaining Costs & Infrastructure Decisions

1. **Hosting choice & budget:** A dedicated 2 vCPU / 2 GB RAM Linux VM (~USD \$6–\$15/month on typical cloud VPS providers) or equivalent private container service is needed once moving to **19.2C/19.2D**. Keep `SQL_RUNNER_ENABLED=false` until budget/provider is approved.
2. **Backend-to-runner transport:** Choose between **same-region private VPC**, **WireGuard tunnel**, or **TLS proxy + backend egress IP allowlist** (mandatory if backend is on PaaS like Render/Northflank without private VPC peering).
3. **`DML` mode timeline:** Confirm keeping `DML` disabled at launch until `QUERY` mode has operated reliably in staging/production.
4. **Staging `V13` audit:** `V13__sql_challenge_foundation.sql` must still be audited and applied on the disposable TiDB staging branch before any remote staging end-to-end test.
5. **Frontend Stage 19.3 timing:** SQL workspace UI (`@codemirror/lang-sql`, `SqlWorkspacePage`) can be built against mock APIs on the laptop right after **19.2E**, without waiting for the remote server.

---

## 10. Strict Restrictions Confirmation

- **Stage 19.2E update:** Implemented `SqlRunnerProperties`, `SqlRunnerClientConfig`, `HttpSqlRunnerClient` (conditional on `app.sql-runner.enabled=true`), **G1** SQL rate limits (`sql-run` 10/min/user, `sql-submit` 5/min/user), **G2** strict `SqlExpectedResultParser` hardening (duplicate keys, duplicate columns, UTF-8 byte cap), **G4** owner-only history retention after unpublishing, and **G5** admin `POST /api/admin/sql/challenges/{id}/validate` (audited, fail-closed `503` when disabled, zero XP/solves).
- **Still pending:** Stage 19.2D real remote MySQL 8.0 sandbox (`MySqlSandboxExecutor`) and full **S1–S16** verification.
- No Docker Desktop, WSL2, or dependencies were installed; no remote server was purchased or provisioned.
- No live TiDB connection was made, no student SQL was executed, and no runner credentials were exposed.
- **`SQL_RUNNER_ENABLED=false`, `JUDGE0_ENABLED=false`, and `EXECUTION_QUEUE_WORKER_ENABLED=false` remain unchanged.**
- No commits, pushes, or deployments were performed.
