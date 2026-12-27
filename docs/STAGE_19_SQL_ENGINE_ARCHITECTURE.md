# CodeArena Stage 19 — DBMS SQL Practice Engine: Architecture & Security Audit

> **Status:** Planning & Architecture Document Only (No Code, No Migrations, No Live Execution)
> **Target Subject:** `dbms` (coexisting alongside DBMS MCQ Practice under shared `topics`)
> **Safety Posture:** `JUDGE0_ENABLED=false`, `EXECUTION_QUEUE_WORKER_ENABLED=false`, zero production TiDB execution

---

## 1. Existing Architecture Analysis

An inspection of the current CodeArena repository confirms a strong foundation for adding a **separate, isolated SQL execution module**, while also confirming why the existing coding execution pipeline must **not** be repurposed verbatim for SQL.

### 1.1 Backend Stack & Layering
- **Runtime:** Java 21, Spring Boot `3.5.16`, Maven, Spring Data JPA, Spring Security (stateless JWT Bearer + HttpOnly refresh cookie), Flyway (`V1`–`V12`).
- **Platform Database:** TiDB Cloud Serverless (MySQL 8.0-compatible, `sslMode=VERIFY_IDENTITY`, `serverTimezone=UTC`, `spring.jpa.hibernate.ddl-auto=none`, HikariCP pool default `max-pool-size=10`, `min-idle=2`, `connection-timeout=10000ms`).
- **Existing Key Tables:**
  - `subjects` (`Subject.java`) — tracks including `dbms` (`is_active`, `is_coming_soon`, `is_published`).
  - `topics` (`Topic.java`, `V11`) — shared across coding problems, MCQs, and future SQL challenges.
  - `problems` (`Problem.java`, extended with nullable `topic_id` in `V11`) — tailored to stdin/stdout programming challenges (`constraints_text`, `input_format`, `output_format`, `sample_input`, `sample_output`).
  - `test_cases` (`TestCase.java`) — stores `input_data` and `expected_output` as plain `TEXT` with `is_sample` flag.
  - `submissions` (`Submission.java`, `V5`) — immutable submission history with `@PrePersist`/`@PreUpdate` XP invariant (`verdict != ACCEPTED => xpAwarded == 0`).
  - `user_problem_solves` (`UserProblemSolve.java`) — first-solve XP guard for coding problems.
  - `submission_jobs`, `execution_provider_state`, `execution_active_leases` (`V9`/`V10`) — Stage 17 durable queue with lease-token fencing, `request_hash` idempotency, bounded retries, and `DbConflictRetry` for TiDB transaction conflicts (`9007`, `40001`, `1205`, `1213`).
  - `mcq_questions`, `mcq_attempts`, `mcq_attempt_answers`, `user_mcq_solves` (`V11`) — separate MCQ domain with anti-XP-farming first-solve table.
  - `admin_audit_logs` (`AdminAuditLog.java`, `V7`) — centralized mutation audit trail via `AdminAuditService`.

### 1.2 Existing Execution Adapter (Why It Cannot Be Reused Directly)
- `CodeExecutionEngine` (`service/execution/CodeExecutionEngine.java`) and `Judge0CodeExecutionEngine` (`@ConditionalOnProperty(prefix = "judge0", name = "enabled", havingValue = "true")`) execute **single-file stdin/stdout programs** via HTTP against `https://api.onlinecompiler.io/api/judge0` using Base64 payloads.
- `ExecutionLanguage` (`service/execution/ExecutionLanguage.java`) supports exactly five languages: `JAVA`, `C`, `CPP`, `PYTHON`, `JAVASCRIPT`.
- **Fundamental mismatches for SQL:**
  1. **No database engine / schema lifecycle:** Judge0/OnlineCompiler runs stateless programs with stdin text; it does not provision isolated MySQL servers, apply `CREATE TABLE` DDL + seed `INSERT` rows per test case, or return structured tabular result sets (column names + typed rows).
  2. **Incorrect comparison semantics:** Plain text diffing (`stdout == expected_output`) breaks on column aliasing rules, NULL formatting, decimal precision, unordered `SELECT` sets, and SQL error diagnostics.
  3. **Provider coupling & rate limits:** Routing SQL through OnlineCompiler consumes the shared 50 RPM coding quota (`EXECUTION_PROVIDER_MAX_RPM=50`) and exposes no fine-grained SQL privilege/statement/row/timeout controls.
  4. **Security boundary:** CodeArena's own TiDB database (`spring.datasource.url`) **must never** execute student SQL under any circumstance—not even inside a "temporary schema" or "read-only transaction"—because a single misconfigured grant, cross-schema query, resource exhaustion (`CROSS JOIN` / recursive CTE), or metadata probe risks platform data integrity and availability.

### 1.3 Auth, XP & Progress Integration Points
- **Auth:** `SecurityConfig.java` uses stateless `JwtAuthenticationFilter` + `RateLimitFilter` + `RestAuthenticationEntryPoint` (`401`) + `RestAccessDeniedHandler` (`403`), with `DispatcherType.ERROR` permitted. Admin endpoints sit under `/api/admin/**` with `@PreAuthorize("hasRole('ADMIN')")`.
- **XP & Leaderboard:** `users.total_xp` is the single authoritative XP balance. Coding XP sums `user_problem_solves.xp_awarded`; MCQ XP sums `user_mcq_solves.xp_awarded` (`ProfileStatsService.java`). Future SQL XP **should follow the exact same separate first-solve table pattern** (`user_sql_solves`) and update `users.total_xp` inside a pessimistic-locked `REQUIRES_NEW` transaction with `DbConflictRetry`—never mutating `total_xp` directly from client input and never mixing SQL XP into Coding XP or MCQ XP.
- **Rate Limiting:** `RateLimitFilter` / `RateLimitProperties` enforces instance-local token buckets (`run`, `submit`, `login`, `register`). SQL `run` and `submit` endpoints must have dedicated buckets.

### 1.4 Existing Frontend Workspace & Admin UI
- **Student workspace:** `ProblemWorkspacePage.jsx` uses a responsive 3-pane layout (`ProblemStatementPane.jsx`, `CodeEditorPane.jsx` with CodeMirror 6, `OutputConsolePane.jsx`) with mobile tabs (`Problem`, `Code`, `Output`).
- **Installed editor packages (`frontend/package.json`):** `@uiw/react-codemirror`, `@codemirror/view`, and language packs for `cpp`, `java`, `javascript`, `python`. **`@codemirror/lang-sql` is not installed yet** and will be added during implementation.
- **Subject/Topic integration:** `SubjectProblemsPage.jsx` and `TopicDetailPage.jsx` already display a `dbms`-specific **"Practical SQL Practice — Coming Soon"** banner, keeping DBMS ready for two learning modes (MCQs + SQL Challenges) under shared `topics`.
- **Admin UI:** `AdminProblemController.java` + `ProblemEditor.jsx` manage coding problems and stdin/stdout test cases. SQL challenges should get a dedicated admin tab/controller reusing `AdminAuditService` and existing authorization conventions.

---

## 2. Recommended SQL Execution Architecture

### 2.1 Core Principle: Strict Physical & Credential Separation
The SQL execution engine runs as a **separate, stateless microservice (`sql-runner`)** with **zero credentials or network connectivity** to:
- Production/staging TiDB Cloud (`DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`)
- Platform `JWT_SECRET`, refresh cookies, or OnlineCompiler keys
- Public internet (outbound egress blocked)

Spring Boot (`codearena-backend`) sends signed/internal HTTP requests to `sql-runner` with the problem's DDL schema, test-case seed SQL, evaluation mode (`SELECT_RESULT_SET` or `STATE_SNAPSHOT`), and the student's SQL query. `sql-runner` executes inside an **ephemeral, isolated MySQL-compatible sandbox**, captures structured columns/rows (or errors), destroys the sandbox immediately, and returns JSON.

### 2.2 Architecture Options Evaluated

| Option | Isolation | MySQL 8.0 Fidelity | Cold Start | Local Dev | Production Fit | Verdict |
|---|---|---|---|---|---|---|
| **A. Execute in platform TiDB schema** | ❌ Shared DB engine | High | ~5 ms | Unsafe | **REJECTED** | ❌ Strictly forbidden |
| **B. In-process H2 (`MODE=MySQL`)** | ⚠️ Same JVM as backend | Medium (missing MySQL functions, window/CTE quirks, DoS risk via JVM heap) | ~10 ms | Easy | Unsafe for untrusted SQL | ❌ Not recommended for untrusted student code |
| **C. Dedicated `sql-runner` + ephemeral MySQL 8.0 database pool in isolated container/VM** | ✅ Separate container, `--network=none` to platform, low-priv ephemeral user per run, hard resource caps | Exact MySQL 8.0 (`utf8mb4`, `STRICT_TRANS_TABLES`, `GROUP BY`, window functions, CTEs) | ~20–80 ms (fresh schema) / ~1 s (container recycle) | Excellent (Docker Compose) | Strong (isolated worker node / Fly.io / Northflank internal service / gVisor) | ✅ **Recommended** |
| **D. Container-per-query MySQL (`docker run`)** | ✅ Maximum | Exact MySQL 8.0 | 4–12 s per query | Slow | High cost / slow UX | ⚠️ Fallback only for high-risk DML challenges |
| **E. Client-side SQLite WASM (`sql.js`)** | ✅ Runs in browser | ❌ SQLite syntax, NOT MySQL | Instant | Easy | Cannot securely grade hidden tests / award XP | ⚠️ Optional preview only, never authoritative grading |

### 2.3 Recommended Design: Hybrid Ephemeral Sandbox (`sql-runner` + MySQL 8.0)
1. **Local Development (Docker Compose):**
   - A dedicated `mysql-sandbox` container (`mysql:8.0`, no host port exposed to browser, no volume mounted to host workspace, `--max_execution_time=2000`, `tmpfs` storage capped at 256 MB, `cpus: 1.0`, `memory: 512m`).
   - A lightweight `sql-runner` service (Spring Boot or Node/Python worker on an isolated internal bridge network) holding only the sandbox admin credential.
2. **Per-Execution Ephemeral Schema + Least-Privilege User:**
   - For every `run` or test case execution, `sql-runner` generates a random identifier `sbx_<uuid>`.
   - Using the sandbox admin connection (never exposed to student SQL):
     1. Creates database `sbx_<uuid>`.
     2. Executes trusted admin-authored `schema_sql` and test-case `seed_sql` (with `FOREIGN_KEY_CHECKS=1`, `STRICT_TRANS_TABLES`).
     3. Creates a throwaway MySQL user `'u_<short_uuid>'@'%'` with minimal privileges **scoped strictly to `sbx_<uuid>.*`**:
        - For **read-only `SELECT` challenges:** `GRANT SELECT ON sbx_<uuid>.*` only.
        - For **DML challenges (`INSERT`/`UPDATE`/`DELETE`):** `GRANT SELECT, INSERT, UPDATE, DELETE ON sbx_<uuid>.*` (no `DROP`, `ALTER`, `CREATE`, `GRANT`, `FILE`, `PROCESS`, `SUPER`, `SHUTDOWN`, `RELOAD`).
     4. Applies per-query resource limits (`MAX_EXECUTION_TIME(2000)`, connection timeout, row fetch cap `500` rows, cell length cap `4 KB`, response payload cap `256 KB`).
   - Executes the **student SQL** using the throwaway `'u_<short_uuid>'` connection only.
   - Immediately in a `finally` block: kills lingering thread if still active (`KILL QUERY`), drops user `'u_<short_uuid>'`, and drops database `sbx_<uuid>`.
3. **Production Evolution Path:**
   - Run `sql-runner` + `mysql-sandbox` inside a dedicated **internal-only private network** (or separate VM/node with gVisor/Firecracker) with no route to TiDB Cloud or the public internet.
   - Periodically recycle the `mysql-sandbox` container (e.g., every N executions or hourly) to eliminate any residual state.

---

## 3. Component Diagram

```mermaid
flowchart LR
    subgraph Browser["Student / Admin Browser (React 19 + Vite)"]
        UI["SqlWorkspacePage\n(Schema Panel + CodeMirror SQL + Results)"]
        AdminUI["Admin SQL Challenge Editor"]
    end

    subgraph Backend["codearena-backend (Spring Boot 3.5)"]
        Sec["SecurityConfig\n(JWT + RateLimit + ROLE_ADMIN)"]
        SqlCtrl["SqlChallengeController\n/api/sql/**"]
        AdminCtrl["AdminSqlChallengeController\n/api/admin/sql/**"]
        SqlSvc["SqlExecutionService\n(Short Read-Only Tx + Orchestration)"]
        Persist["SqlSubmissionPersistenceService\n(Pessimistic Lock + DbConflictRetry)"]
        Compare["SqlResultComparator\n(Normalized Set / Ordered Comparison)"]
        Audit["AdminAuditService"]
    end

    subgraph PlatformDB["Platform DB (TiDB Cloud Serverless)"]
        Meta["sql_challenges, sql_test_cases,\nsql_submissions, user_sql_solves,\nusers, topics, admin_audit_logs"]
    end

    subgraph IsolatedNet["Isolated Internal Sandbox Network (NO TiDB / NO Egress)"]
        Runner["sql-runner Microservice\n(Internal Auth Token + Queue Cap)"]
        MySQL["mysql-sandbox (MySQL 8.0)\nCPU/RAM/tmpfs Limits"]
        TmpDB["Ephemeral Schema sbx_uuid\n+ Least-Privilege User u_uuid"]
    end

    UI -->|"HTTPS + Bearer JWT"| Sec
    AdminUI -->|"HTTPS + ROLE_ADMIN JWT"| Sec
    Sec --> SqlCtrl
    Sec --> AdminCtrl
    SqlCtrl --> SqlSvc
    AdminCtrl --> Audit
    SqlSvc -->|"1. Short Read Tx"| Meta
    SqlSvc -->|"2. Internal HTTP (No DB Creds)"| Runner
    Runner -->|"Admin Setup/Teardown"| MySQL
    MySQL --- TmpDB
    Runner -->|"Low-Priv Student Exec"| TmpDB
    SqlSvc --> Compare
    SqlSvc -->|"3. Short Write Tx (Submit Only)"| Persist
    Persist --> Meta
```

---

## 4. Execution Lifecycle

### 4.1 `Run` Flow (Sample Dataset Only, Non-Persistent)
```mermaid
sequenceDiagram
    participant U as Student Browser
    participant B as codearena-backend
    participant T as TiDB (Platform)
    participant R as sql-runner
    participant M as mysql-sandbox

    U->>B: POST /api/sql/challenges/{slug}/run { query }
    B->>B: Auth JWT + RateLimit (sql_run) + Payload Size/Syntax Pre-Check
    B->>T: Short read-only tx: load published challenge + sample test case(s)
    T-->>B: schema_sql, seed_sql, expected_result, challenge_mode
    B->>R: POST /internal/v1/execute (internal token, query, DDL, seed, limits)
    R->>M: CREATE DATABASE sbx_uuid + apply schema_sql & seed_sql
    R->>M: CREATE USER u_uuid with minimal privileges on sbx_uuid.*
    R->>M: Execute student query as u_uuid (timeout, max rows, max bytes)
    M-->>R: ResultSet (columns, rows, rowCount, durationMs) OR SQL error
    R->>M: finally: KILL QUERY, DROP USER u_uuid, DROP DATABASE sbx_uuid
    R-->>B: Structured execution response (sanitized errors, truncated rows)
    B->>B: SqlResultComparator compares actual vs expected (sample only)
    B-->>U: 200 OK { status, columns, rows, expectedColumns, expectedRows, matched, timeMs }
```

### 4.2 `Submit` Flow (All Sample + Hidden Test Cases, Persistent + XP)
1. **Validation & Short Read Tx:** Verify authenticated student, challenge is published and linked to a published topic (or null topic), rate limit (`sql_submit`), query length (`<= 16 KB`), and reject empty/whitespace-only queries. Load **all** test cases (sample + hidden) and release the TiDB connection **before** calling `sql-runner` (mirroring `SubmissionService.java`!).
2. **Bounded Execution:** Execute each test case inside its own fresh `sbx_<uuid>` sandbox (never share state across test cases or users). Stop early on syntax/runtime/timeout error or optionally evaluate all cases for pass-count summary.
3. **Hidden Test Confidentiality:** For hidden test cases (`is_sample = false`), **never** return `seed_sql`, `expected_output`, actual table rows, or internal stack traces—only `passedCount`, `totalCount`, `failedCaseOrder`, verdict, and safe error category/message.
4. **Result Comparison (`SqlResultComparator`):**
   - Normalize column labels (case-insensitive optional policy per challenge).
   - Compare row counts and column counts first.
   - Normalize SQL types consistently (`DECIMAL` scale comparison, `DATE`/`TIMESTAMP` ISO-8601 UTC formatting, `NULL` distinct from `""` and `"NULL"`).
   - Support challenge-configurable **`order_sensitive`**:
     - `false` (default for most `SELECT` queries): sort canonicalized row tuples as multisets (preserving duplicate rows!).
     - `true` (for `ORDER BY` / `LIMIT` challenges): strict positional row comparison.
   - For **DML challenges (`INSERT`/`UPDATE`/`DELETE`)**: run an admin-defined `verification_query` (e.g., `SELECT id, name, salary FROM employees ORDER BY id`) inside the same sandbox **after** the student's DML executes, and compare the post-DML snapshot against expected output.
5. **Atomic Persistence & XP Award:** Inside a short `REQUIRES_NEW` transaction wrapped with `DbConflictRetry`:
   - Persist row in `sql_submissions`.
   - If `verdict == ACCEPTED`, pessimistically lock `users` row (`findActiveByIdForUpdate`), check `user_sql_solves(user_id, challenge_id)`, and award XP **only on the first correct solve** (never clearing Hibernate persistence context mid-transaction, avoiding the Stage 18.1 H1 issue!).

---

## 5. Security Threat Model

| # | Threat | Risk | Mitigation |
|---|---|---|---|
| **T1** | Accessing production CodeArena TiDB (`users`, `mcq_questions`, credentials) | Critical | `sql-runner` and `mysql-sandbox` run in an isolated network with **zero** TiDB credentials or routing. |
| **T2** | Cross-student data leakage or leftover tables | Critical | Unique `sbx_<uuid>` schema + `u_<uuid>` user per execution, always dropped in `finally`; periodic container recycle; no shared DB users. |
| **T3** | Privilege escalation (`GRANT`, `FILE`, `LOAD_FILE()`, `INTO OUTFILE`, `information_schema` probing) | Critical | Throwaway user granted only `SELECT` (or `SELECT, INSERT, UPDATE, DELETE` for DML challenges) on `sbx_<uuid>.*`. Server started with `secure_file_priv=""` (disabled), `local_infile=0`, `skip_name_resolve`. |
| **T4** | Denial of Service (infinite recursive CTE, Cartesian `CROSS JOIN`, `SLEEP(999)`, `BENCHMARK()`, huge result sets) | High | MySQL `max_execution_time=2000` ms, JDBC `setQueryTimeout(2)`, `cte_max_recursion_depth=100`, row fetch cap (`500`), cell/payload byte cap (`4 KB` / `256 KB`), container CPU/RAM/tmpfs limits, and bounded worker concurrency. |
| **T5** | Destructive DDL / stacked queries (`DROP DATABASE`, `CREATE USER`, `; DROP TABLE ...`) | High | `allowMultiQueries=false` on JDBC for read-only challenges; restricted DML user lacks `DROP`/`ALTER`/`CREATE`/`TRUNCATE` privileges. Multiple statements allowed only for explicitly flagged DML challenges via controlled parser split. |
| **T6** | Container escape / host filesystem / SSRF | Critical | Non-root container user, read-only root filesystem (except capped `tmpfs` for `/var/lib/mysql` and `/tmp`), `cap_drop: ALL`, `no-new-privileges: true`, no host binds, egress firewall blocking all external IPs/metadata endpoints (`169.254.169.254`). |
| **T7** | Credential / internal error leakage | High | Strip hostnames, schema names (`sbx_<uuid>`), JDBC URLs, and driver stack traces from errors returned to students. Never pass internal tokens or DB passwords in API responses or logs. |
| **T8** | Hidden test-case extraction | Medium | Hidden `seed_sql`, `expected_result_json`, and `verification_query` never leave the backend/runner. Student endpoints return only pass/fail counts and `failedCaseOrder` for hidden cases. |
| **T9** | XP farming / race-condition duplicate awards | Medium | Separate `user_sql_solves` unique `(user_id, challenge_id)` constraint, pessimistic lock on `users`, server-side evaluation only, and `DbConflictRetry`. |
| **T10** | Unauthenticated or student access to admin SQL management | High | Enforce `/api/admin/**` `hasRole("ADMIN")` + `@PreAuthorize("hasRole('ADMIN')")` + `AdminAuditService` logging on every mutation. |
| **T11** | Admin-authored malicious DDL/seed SQL | Medium | Only `ROLE_ADMIN` can author `schema_sql`/`seed_sql`, still executed exclusively inside the isolated `mysql-sandbox` (never TiDB), validated on save/publish via a dry-run check. |
| **T12** | Request flooding exhausting sandbox pool | High | Dedicated `RateLimitFilter` buckets (`sql_run`, `sql_submit`), per-user concurrency guard (1 active run/user), and internal queue cap returning `429 Too Many Requests` with `Retry-After`. |

---

## 6. Database Design (Planned — Do NOT Create Migration Yet)

Keep SQL challenges **separate from `problems` (stdin/stdout coding)** and **`mcq_questions`**, while reusing `subjects`, `topics`, `users`, and `admin_audit_logs`. When implementation begins, this will be an additive Flyway migration (e.g., `V13__sql_practice_foundation.sql`), strictly TiDB Cloud Serverless v8.5.3 compatible (relying on application validation alongside CHECK constraints since `@@tidb_enable_check_constraint = 0` on TiDB).

### 6.1 Planned Tables

1. **`sql_challenges`**
   - `id` `BIGINT PK AUTO_INCREMENT`
   - `subject_id` `BIGINT NOT NULL FK -> subjects(id)` (restricted to `dbms` initially)
   - `topic_id` `BIGINT NULL FK -> topics(id) ON DELETE SET NULL`
   - `slug` `VARCHAR(120) NOT NULL UNIQUE`
   - `title` `VARCHAR(180) NOT NULL`
   - `difficulty` `VARCHAR(20) NOT NULL` (`EASY`, `MEDIUM`, `HARD`)
   - `statement` `TEXT NOT NULL`
   - `challenge_mode` `VARCHAR(20) NOT NULL DEFAULT 'QUERY'` (`QUERY` = read-only `SELECT`, `DML` = `INSERT`/`UPDATE`/`DELETE` + `verification_query`)
   - `schema_sql` `MEDIUMTEXT NOT NULL` (trusted `CREATE TABLE` DDL executed in sandbox)
   - `schema_summary_json` `TEXT NULL` (pre-parsed table/column/type/PK/FK metadata for fast frontend schema panel rendering without touching sandbox)
   - `starter_query` `TEXT NULL`
   - `explanation` `TEXT NULL`
   - `order_sensitive` `BOOLEAN NOT NULL DEFAULT FALSE`
   - `case_sensitive_columns` `BOOLEAN NOT NULL DEFAULT FALSE`
   - `max_execution_ms` `INT NOT NULL DEFAULT 2000`
   - `max_rows` `INT NOT NULL DEFAULT 500`
   - `xp_reward` `INT NOT NULL DEFAULT 15`
   - `display_order` `INT NOT NULL DEFAULT 0`
   - `is_published` `BOOLEAN NOT NULL DEFAULT FALSE`
   - `created_at` `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`
   - `updated_at` `TIMESTAMP NULL`
   - Indexes: `(subject_id, is_published, display_order)`, `(topic_id, is_published, display_order)`

2. **`sql_test_cases`**
   - `id` `BIGINT PK AUTO_INCREMENT`
   - `challenge_id` `BIGINT NOT NULL FK -> sql_challenges(id) ON DELETE CASCADE`
   - `name` `VARCHAR(120) NULL`
   - `seed_sql` `MEDIUMTEXT NOT NULL` (trusted `INSERT` dataset for this test case)
   - `verification_query` `TEXT NULL` (required only when `challenge_mode = 'DML'`)
   - `expected_result_json` `MEDIUMTEXT NOT NULL` (`{ "columns": [...], "rows": [[...]] }`)
   - `is_sample` `BOOLEAN NOT NULL DEFAULT FALSE` (only `true` rows exposed to students)
   - `order_index` `INT NOT NULL DEFAULT 0`
   - `created_at` `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`
   - Index: `(challenge_id, is_sample, order_index)`

3. **`sql_submissions`**
   - `id` `BIGINT PK AUTO_INCREMENT`
   - `user_id` `BIGINT NOT NULL FK -> users(id)`
   - `challenge_id` `BIGINT NOT NULL FK -> sql_challenges(id)`
   - `query_text` `MEDIUMTEXT NOT NULL`
   - `verdict` `VARCHAR(30) NOT NULL` (`ACCEPTED`, `WRONG_ANSWER`, `SQL_ERROR`, `TIME_LIMIT_EXCEEDED`, `MEMORY_OR_OUTPUT_LIMIT`, `INTERNAL_ERROR`)
   - `passed_count` `INT NOT NULL DEFAULT 0`
   - `total_count` `INT NOT NULL DEFAULT 0`
   - `failed_case_order` `INT NULL`
   - `execution_time_ms` `INT NULL`
   - `error_message` `VARCHAR(500) NULL` (sanitized student-safe message)
   - `xp_awarded` `INT NOT NULL DEFAULT 0`
   - `created_at` `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`
   - Indexes: `(user_id, challenge_id, created_at)`, `(user_id, created_at)`

4. **`user_sql_solves`** (anti-XP-farming guard, mirrors `user_problem_solves` and `user_mcq_solves`)
   - `id` `BIGINT PK AUTO_INCREMENT`
   - `user_id` `BIGINT NOT NULL FK -> users(id)`
   - `challenge_id` `BIGINT NOT NULL FK -> sql_challenges(id)`
   - `accepted_submission_id` `BIGINT NOT NULL FK -> sql_submissions(id)`
   - `xp_awarded` `INT NOT NULL`
   - `solved_at` `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`
   - Unique: `uq_user_sql_solve (user_id, challenge_id)`

### 6.2 Profile Stats Integration
Extend `ProfileStatsResponse` additively with:
- `sqlXp` (`SUM(user_sql_solves.xp_awarded)`)
- `sqlSolvedCount` (`COUNT(user_sql_solves)`)
- `sqlSubmissionCount`
- `sqlAccuracyPercent`

So `totalXp = codingXp + mcqXp + sqlXp` remains strictly auditable and transparent without double counting.

---

## 7. Backend API Design

All student endpoints require valid JWT (`anyRequest().authenticated()`), matching `TopicController` and `McqController`. All admin endpoints require `ROLE_ADMIN` and log mutations via `AdminAuditService`.

### 7.1 Student Endpoints (`SqlChallengeController`)
- `GET /api/sql/challenges?subjectSlug=dbms&topicSlug=&difficulty=&page=0&size=20`
  - Returns published challenges from eligible subjects/published topics (never exposes `seed_sql` or hidden test cases).
- `GET /api/sql/challenges/{slug}`
  - Returns full statement, `schemaSummary`, `challengeMode`, `starterQuery`, `orderSensitive`, `maxExecutionMs`, `xpReward`, `solved` flag, and **sample test cases only** (`sampleInputPreview` + `expectedColumns`/`expectedRows`).
- `POST /api/sql/challenges/{slug}/run`
  - Body: `{ "query": "SELECT ..." }`
  - Rate-limited (`sql_run`), non-persistent. Executes against sample test case(s) only. Returns `{ verdict, columns, rows, rowCount, truncated, expectedColumns, expectedRows, matched, executionTimeMs, errorMessage }`.
- `POST /api/sql/challenges/{slug}/submit`
  - Body: `{ "query": "SELECT ..." }`
  - Optional header: `Idempotency-Key` (for safe retries).
  - Rate-limited (`sql_submit`). Executes against **all** sample + hidden test cases. Persists `sql_submissions` and awards first-solve XP via `user_sql_solves`.
  - Returns `{ submissionId, verdict, passedCount, totalCount, failedCaseOrder, executionTimeMs, xpAwarded, newlySolved, errorMessage, sampleFeedback }`.
- `GET /api/sql/challenges/{slug}/submissions`
  - Returns authenticated student's own submission history for that challenge (scoped by `authentication.getName()`).

### 7.2 Admin Endpoints (`AdminSqlChallengeController`, `@PreAuthorize("hasRole('ADMIN')")`)
- `GET /api/admin/sql/challenges` — filterable by `topicId`, `difficulty`, `published`, `challengeMode`, paginated.
- `GET /api/admin/sql/challenges/{id}` — full detail including `schemaSql`, `explanation`, and all test cases.
- `POST /api/admin/sql/challenges` — create draft SQL challenge (`SQL_CHALLENGE_CREATED` audit event).
- `PUT /api/admin/sql/challenges/{id}` — update metadata, DDL, starter query, comparison flags (`SQL_CHALLENGE_UPDATED`).
- `POST /api/admin/sql/challenges/{id}/test-cases` — add sample or hidden test case (`SQL_TEST_CASE_CREATED`).
- `PUT /api/admin/sql/challenges/{id}/test-cases/{testCaseId}` — update test case.
- `DELETE /api/admin/sql/challenges/{id}/test-cases/{testCaseId}` — delete test case.
- `POST /api/admin/sql/challenges/{id}/validate` — executes the admin's reference `solutionQuery` against `schemaSql` + all test cases inside `mysql-sandbox` to auto-generate/verify `expected_result_json` and `schema_summary_json` before publishing!
- `PATCH /api/admin/sql/challenges/{id}/publish` / `/unpublish` — requires at least 1 sample test case, valid DDL, and valid expected output before publishing.

### 7.3 Internal Runner Contract (`sql-runner`, NOT publicly exposed)
- `POST /internal/v1/execute` — authenticated with shared `SQL_RUNNER_INTERNAL_TOKEN` header (constant-time comparison).
- `GET /internal/v1/health` — reports sandbox MySQL pool readiness and active concurrency slot count.
- Feature flag in `application.properties`:
  - `app.sql-runner.enabled=${SQL_RUNNER_ENABLED:false}` (default `false` so deployments without the sandbox fail gracefully with `503 Service Unavailable`).
  - `app.sql-runner.base-url=${SQL_RUNNER_BASE_URL:}`
  - `app.sql-runner.internal-token=${SQL_RUNNER_INTERNAL_TOKEN:}`

---

## 8. Frontend Component Design

Follow the existing CodeArena warm stone (`#FAF7F2` / `#E6E0D6`) and terracotta (`#D95D24`) design system and mirror `ProblemWorkspacePage.jsx`'s responsive layout:

### 8.1 Student Routes & Components
- Replace the DBMS "Coming Soon" placeholder in `SubjectProblemsPage.jsx` and `TopicDetailPage.jsx` once `sql_runner` is live (keep it until then!).
- New routes in `App.jsx`:
  - `/subjects/:slug/sql` → `SqlChallengesPage.jsx` (filterable by Topic & Difficulty, solved badges, XP rewards)
  - `/workspace/sql/:slug` → `SqlWorkspacePage.jsx`
- Modular workspace panes under `frontend/src/components/sql/`:
  - `SqlStatementPane.jsx` — tabs: **Description** (statement, rules like `order_sensitive`, sample expected table) | **Schema** (expandable table cards showing columns, SQL types, PK/FK badges, nullable, and sample rows preview) | **My Submissions** (verdict pills, runtime, XP, click to inspect query).
  - `SqlEditorPane.jsx` — CodeMirror 6 with `@codemirror/lang-sql` (MySQL dialect + schema-aware table/column autocomplete!), **Run** button, **Submit** button, **Reset Query** button, keyboard shortcuts (`Ctrl/Cmd+Enter` = Run, `Ctrl/Cmd+Shift+Enter` = Submit).
  - `SqlResultPane.jsx` — clean horizontally scrollable tabular result grid (monospace numeric alignment, explicit `NULL` pill badge distinct from empty string), **Your Output** vs **Expected Output** tabs, execution status banner (`ACCEPTED`, `WRONG_ANSWER`, `SQL_ERROR`, `TIME_LIMIT_EXCEEDED`), execution time, row truncation warning if `rowCount >= 500`, and pass/fail summary across sample & hidden cases.
- Mobile responsiveness: reuse `ProblemWorkspacePage.jsx`'s tabbed switcher (`Problem / Schema`, `SQL Editor`, `Results`) with `min-h-[40px]` touch targets and `overflow-x-auto` tables.
- Service/utils: `frontend/src/services/sqlService.js` (reusing shared `apiClient` from `api.js`), `frontend/src/utils/sqlWorkspaceUtils.js` (cell formatting, error classification, query persistence in `localStorage` keyed by challenge slug — **never** storing tokens or secrets).

### 8.2 Admin Components
- New sidebar entry in `AdminSidebar.jsx`: **SQL Challenges**.
- `frontend/src/components/admin/SqlChallengeManagement.jsx` — filter/list/publish/unpublish table.
- `frontend/src/components/admin/SqlChallengeEditor.jsx` — form for title/slug/topic/difficulty/XP/`challengeMode`/`orderSensitive`, DDL editor (`schemaSql`), test-case manager (`seedSql`, `verificationQuery`, sample flag), and a **"Validate with Reference Solution"** button invoking `POST /api/admin/sql/challenges/{id}/validate`.
- `frontend/src/components/ProfilePage.jsx` / `McqProgressCard.jsx` — extend additively to show **SQL XP** and **SQL Challenges Solved** alongside Coding and MCQ stats.

---

## 9. Testing Strategy

1. **Unit Tests (Offline, No DB/Docker Required):**
   - `SqlResultComparatorTest`: multiset vs ordered comparison, duplicate row preservation, `NULL` vs `""`, `DECIMAL(10,2)` vs `10.0`, column count/name mismatches, date/timestamp normalization, truncation handling.
   - `SqlValidationTest`: query size cap, empty query rejection, `SQL_ERROR` message sanitization (never leaking `sbx_<uuid>`, hostnames, or JDBC URLs).
   - Frontend `sqlWorkspaceUtils.test.js`: tabular cell rendering (`NULL`, booleans, numbers), error classification (`401`, `403`, `429`, `503`), draft query helpers.
2. **Backend Security & API Contract Tests (`@WebMvcTest` + Real `SecurityConfig`):**
   - Unauthenticated access to `/api/sql/**` returns `401`.
   - `STUDENT` blocked from `/api/admin/sql/**` with `403`.
   - `ADMIN` can CRUD/publish/unpublish and triggers `AdminAuditService`.
   - Hidden `seed_sql`, `verification_query`, and `expected_result_json` never appear in student DTOs.
   - `SQL_RUNNER_ENABLED=false` returns clean `503 Service Unavailable`.
3. **Persistence & XP Concurrency Tests (H2 MySQL Mode):**
   - Flyway `V1`–`V13` + Hibernate `ddl-auto=validate`.
   - First-solve SQL XP awarded once; duplicate/concurrent `ACCEPTED` submissions award `0` XP.
   - `sqlXp` separated cleanly from `codingXp` and `mcqXp` in `ProfileStatsService`.
4. **Sandbox Security Integration Tests (Opt-in Docker Profile `sql-sandbox-it`):**
   - Verify `SELECT * FROM mysql.user` fails with permission denied.
   - Verify `SELECT LOAD_FILE('/etc/passwd')` fails.
   - Verify `DROP TABLE` / `ALTER TABLE` / `CREATE TABLE` fails under read-only user.
   - Verify recursive CTE / `SLEEP(10)` terminates within `max_execution_time`.
   - Verify large cross-join stops at row/byte cap.
   - Verify schema `sbx_<uuid>` and user `u_<uuid>` are dropped even when query errors or times out.
   - Verify zero network reachability from `mysql-sandbox` to external IPs / platform backend.
   - Verify two concurrent students cannot see each other's schemas or DML modifications.
5. **Frontend E2E (Playwright, Local Sandbox):**
   - Navigate DBMS → Topic → SQL Challenge → inspect Schema panel → Run wrong query → see diff → fix & Submit → verify `ACCEPTED`, XP update, submission history, and mobile tab layout.

---

## 10. Implementation Milestones

| Phase | Scope | Exit Criteria |
|---|---|---|
| **19.1 — Database & Backend Domain** | Additive Flyway `V13`, entities (`SqlChallenge`, `SqlTestCase`, `SqlSubmission`, `UserSqlSolve`), repositories, DTOs, `SqlResultComparator`, `AdminSqlChallengeController`, `SqlChallengeController` (behind `SQL_RUNNER_ENABLED=false`). | Full H2 + security + unit test suite passing; TiDB v8.5.3 DDL audit passed before any live migration. |
| **19.2 — Isolated `sql-runner` Sandbox (Local)** | Standalone `sql-runner` service + Docker Compose `mysql-sandbox` (MySQL 8.0, low-priv ephemeral user/schema, timeouts, resource limits, health check). | All sandbox security integration tests (T1–T12) pass locally. |
| **19.3 — Student & Admin Frontend** | Install `@codemirror/lang-sql`; build `SqlChallengesPage`, `SqlWorkspacePage` (3-pane + mobile tabs), `SqlChallengeManagement`, `SqlChallengeEditor`, and Profile SQL XP stats. | Frontend unit tests, lint (`0` errors), production build, and Playwright smoke test pass. |
| **19.4 — Initial DBMS SQL Content Pack** | Author 20–30 curated challenges across existing DBMS topics (`SELECT`, `WHERE`, `GROUP BY`/`HAVING`, `JOIN`s, subqueries, CTEs, window functions, and 3–5 DML challenges), each validated via `/validate`. | Every challenge passes its own reference solution and has >=1 sample + >=2 hidden test cases. |
| **19.5 — Production Hardening & Rollout** | Deploy `sql-runner` + `mysql-sandbox` to an isolated private network (no TiDB credentials, no internet egress), load-test concurrency & container recycle, enable `SQL_RUNNER_ENABLED=true` gradually. | Security sign-off, alert metrics, and verified rollback (`SQL_RUNNER_ENABLED=false`). |

---

## 11. Risks and Limitations

1. **Operational overhead of MySQL 8.0 sandbox:** Running an isolated MySQL server consumes ~300–512 MB RAM even when idle. Free-tier PaaS plans may require running `sql-runner` on a dedicated small VM/service or keeping it local-only during demos.
2. **TiDB vs. MySQL 8.0 dialect nuances:** MySQL 8.0 is the right sandbox target (supports standard SQL, CTEs, window functions, strict mode). Note that `sql_challenges` metadata lives in TiDB, where `@@tidb_enable_check_constraint = 0`, so all enum/range/non-empty invariants must be enforced in Java validation as well.
3. **DML multi-statement handling:** Allowing `INSERT`/`UPDATE`/`DELETE` challenges requires careful privilege scoping (`SELECT, INSERT, UPDATE, DELETE` only) and post-execution `verification_query` grading. Keep **Phase 19.1–19.3** focused on `QUERY` (read-only `SELECT`) first if time is tight, then enable `DML` once sandbox security tests pass.
4. **Nondeterministic query output:** Queries with ties in `ORDER BY` or `LIMIT` without tie-breakers can cause flaky grading; challenge authors must include deterministic ordering in problem statements or use `order_sensitive = false` with explicit unique sort keys.
5. **No shared execution quota with coding:** Even though `sql-runner` does not hit OnlineCompiler, it shares CPU/memory on the host if colocated during local dev; keep concurrency capped (`2`–`4` simultaneous executions locally).
6. **Out-of-scope for Stage 19:** Cross-engine SQL dialects (PostgreSQL/Oracle), stored procedures/triggers, transaction isolation lab simulations, and executing SQL directly against TiDB.

---

## 12. Safety Posture Confirmation

- Zero existing application files, SQL migrations (`V1`–`V12`), or live databases were modified.
- `JUDGE0_ENABLED=false` and `EXECUTION_QUEUE_WORKER_ENABLED=false` remain unchanged.
- No student SQL was executed.
- No commits, pushes, or deployments were performed.
