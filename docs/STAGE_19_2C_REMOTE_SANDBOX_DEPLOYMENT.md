# CodeArena — Stage 19.2C: Remote Linux SQL Sandbox Deployment Blueprint

> **Status:** Static Blueprint Only — **No Containers Built or Run, No Server Provisioned**
> **Baseline:** Stage 19.1 (`164/164`) → 19.2A/19.2A.1 (`174/174`) → 19.2B (`sql-runner` `12/12`)
> **Safety Flags (Unchanged):** `SQL_RUNNER_ENABLED=false`, `JUDGE0_ENABLED=false`, `EXECUTION_QUEUE_WORKER_ENABLED=false`
> **Developer Laptop:** Windows 11, Docker-free, WSL2-free.

---

## 1. Existing Implementation Inspection & Incompatibilities Found

| # | Incompatibility Discovered | Resolution Applied / Planned |
|---|---|---|
| **I1** | `sql-runner/application.properties` reads `SQL_RUNNER_INTERNAL_TOKEN` env var only, not Docker secret files (`*_FILE`). | Resolved in `sql-runner/Dockerfile` entrypoint: loads `/run/secrets/sql_runner_internal_token` into `SQL_RUNNER_INTERNAL_TOKEN` before `exec java`. |
| **I2** | `InternalTokenAuthFilter` protects `GET /internal/sql/health` — a bare `wget` healthcheck would always fail with `401`. | Resolved in `sql-sandbox/docker-compose.yml`: healthcheck reads `/run/secrets/sql_runner_internal_token` and sends `X-Sql-Runner-Token` (auth never weakened). |
| **I3** | `GET /internal/sql/health` returns `status: "DOWN"` while Stage 19.2B `UnavailableSqlSandboxExecutor` is active. | Healthcheck checks HTTP `200` + JSON key `maxConcurrency` until the real MySQL sandbox executor is implemented in Stage 19.2D (then tighten to `grep -q '"status":"UP"'`). |
| **I4** | `sql-runner/pom.xml` intentionally omits `mysql-connector-j` in Stage 19.2B. | Expected; real JDBC driver + `MySqlSandboxExecutor` belong to Stage 19.2D. |
| **I5** | Root `.gitignore` ignored `backend/target/` only, not `sql-runner/target/` or `sql-sandbox/secrets/*`. | Resolved in root `.gitignore` + `sql-sandbox/secrets/.gitignore`. |
| **I6** | `sql-runner/Dockerfile` and `.dockerignore` did not exist yet. | Added matching `backend/Dockerfile` non-root Alpine Java 21 conventions. |

---

## 2. Architecture Diagram

```mermaid
flowchart LR
    subgraph Public["Public CodeArena Platform"]
        Browser["Student Browser\n(Zero Installs)"]
        Backend["codearena-backend\n(Spring Boot + TiDB Cloud)\nSQL_RUNNER_ENABLED=false"]
    end

    subgraph RemoteHost["Future Remote Linux Server (Ubuntu 24.04 LTS)"]
        Firewall["UFW / Cloud Firewall\nDENY 3306, 8081 Public\nALLOW 443/WireGuard from Backend IP"]
        Ingress["Private TLS Proxy / WireGuard\n(Terminates TLS / Tunnel)"]

        subgraph NetB["backend-to-runner (internal: true)"]
            Runner["sql-runner (Java 21)\nUID 10001 | read_only | cap_drop: ALL\n0.75 CPU | 384 MB | PIDs 128"]
        end

        subgraph NetS["sandbox-internal (internal: true, NO Egress)"]
            MySQL["mysql-sandbox (MySQL 8.0.40)\nNO Host Port | tmpfs 256 MB\n1.0 CPU | 512 MB | PIDs 200"]
        end

        Secrets["/run/secrets/ (mode 600 on host)\nmysql_sandbox_root_password\nsql_runner_internal_token"]
    end

    Browser -->|"HTTPS + JWT"| Backend
    Backend -->|"TLS/WireGuard + X-Sql-Runner-Token"| Firewall
    Firewall --> Ingress
    Ingress --> Runner
    Runner -->|"Admin Setup / KILL / Drop\n+ Low-Priv u_uuid Exec"| MySQL
    Secrets -.->|"Mounted Read-Only"| Runner
    Secrets -.->|"Mounted Read-Only"| MySQL
```

---

## 3. Directory Structure

```text
codearena/
├── .gitignore                                    # Ignores sql-runner/target/ and real secret files
├── sql-runner/
│   ├── Dockerfile                                # Multi-stage non-root Java 21 image + *_FILE loader
│   ├── .dockerignore                             # Excludes target/, secrets/, .env, docs
│   ├── pom.xml                                   # Zero TiDB/JPA/Flyway deps (Stage 19.2B)
│   └── src/...
└── sql-sandbox/
    ├── docker-compose.yml                        # Isolated two-container blueprint
    ├── mysql/
    │   └── my.cnf                                # Hardened MySQL 8.0 sandbox configuration
    └── secrets/
        ├── .gitignore                            # Allows only .gitignore and *.example
        ├── mysql_sandbox_root_password.txt.example
        └── sql_runner_internal_token.txt.example
```

---

## 4. Docker Compose & Network Security Design

- **`mysql-sandbox` (`mysql:8.0.40`):**
  - **No published host ports** (`3306` never exposed publicly or to the host).
  - **Private network only:** `sandbox-internal` (`driver: bridge`, `internal: true`).
  - **Ephemeral storage:** `tmpfs` for `/var/lib/mysql` (`256m`), `/tmp` (`64m`), `/var/run/mysqld` (`16m`) with `noexec,nosuid`.
  - **Hardening:** `cap_drop: [ALL]` + minimal MySQL startup caps (`CHOWN`, `SETUID`, `SETGID`, `DAC_OVERRIDE`), `no-new-privileges:true`, `cpus: 1.0`, `mem_limit: 512m`, `pids_limit: 200`.
  - **Note on `read_only`:** MySQL writes pid/socket/temp files into `tmpfs` mounts while `my.cnf` is mounted `:ro`.
- **`sql-runner` (`../sql-runner/Dockerfile`):**
  - **Non-root:** `user: "10001:10001"`, **`read_only: true`** rootfs, `tmpfs /tmp` (`32m`, `noexec,nosuid`), **`cap_drop: [ALL]`**, `no-new-privileges:true`.
  - **Resources:** `cpus: 0.75`, `mem_limit: 384m`, `pids_limit: 128`.
  - **Networks:** attached to `sandbox-internal` (to reach `mysql-sandbox:3306`) and `backend-to-runner` (to receive authenticated internal HTTP from the private TLS/WireGuard ingress).
  - **No outbound internet:** both Docker bridges specify `internal: true`.
  - **Wait for DB health:** `depends_on.mysql-sandbox.condition: service_healthy`.
- **Log rotation:** `json-file` driver capped at `10m × 3` files per container.

---

## 5. MySQL 8.0 Security Configuration (`sql-sandbox/mysql/my.cnf`)

- `local_infile = OFF` and `secure_file_priv =` (empty) disable client/server file read & write vectors (`LOAD DATA LOCAL INFILE`, `LOAD_FILE()`, `INTO OUTFILE`, `INTO DUMPFILE`).
- `skip_name_resolve = ON`, `disable_log_bin`, `performance_schema = OFF`.
- `sql_mode = STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION`.
- Server-enforced limits aligned with approved Stage 19.2 caps:
  - `max_execution_time = 2000` (ms)
  - `cte_max_recursion_depth = 100`
  - `max_connections = 40` (reserves headroom for admin `KILL` & cleanup)
  - `tmp_table_size = 16M`, `max_heap_table_size = 16M`
  - `innodb_buffer_pool_size = 128M`, `innodb_redo_log_capacity = 32M`

### `QUERY` vs. `DML` Privilege Model
- **`QUERY` mode (ships first):** Per execution, `sql-runner` creates `sbx_<uuid>` and throwaway user `'u_<short_uuid>'@'%'` with **`GRANT SELECT ON sbx_<uuid>.*`** only (plus `allowMultiQueries=false` in JDBC).
- **`DML` mode (remains disabled: `SQL_RUNNER_DML_ENABLED=false`):** Requires additional risk review for multi-statement splitting, uncommitted transactions, and table-rewrite abuse. Even when enabled later, grants stay limited to `SELECT, INSERT, UPDATE, DELETE` on `sbx_<uuid>.*` only.
- **Important Caveat:** MySQL settings alone **do not** prove complete isolation. Defense-in-depth combines MySQL grants + `allowMultiQueries=false` + `internal: true` networks + container cgroups + `read_only`/`tmpfs` + watchdog `KILL` + orphan reaper + real **S1–S16** integration verification.

---

## 6. Secret Management

- **Zero real secrets in Git, Dockerfiles, frontend configs, or logs.**
- Example templates only:
  - `sql-sandbox/secrets/mysql_sandbox_root_password.txt.example`
  - `sql-sandbox/secrets/sql_runner_internal_token.txt.example`
- **Remote generation (future Linux server only):**
  ```bash
  cd sql-sandbox/secrets
  umask 077
  openssl rand -base64 32 | tr -d '\n' > mysql_sandbox_root_password.txt
  openssl rand -base64 32 | tr -d '\n' > sql_runner_internal_token.txt
  chmod 600 *.txt
  ```
- Note on file-mounted permissions: in Docker Compose standalone, verify UID `10001` inside `sql-runner` can read `/run/secrets/sql_runner_internal_token` (or adjust host group/ACL or use Docker Swarm secret `uid`/`gid`/`mode: 0400`).
- **Frontend isolation:** Neither `mysql_sandbox_root_password` nor `sql_runner_internal_token` nor `SQL_RUNNER_BASE_URL` ever appears in Vite/React builds.
- **Rotation:** Generate new `sql_runner_internal_token` → update remote secret file → restart `sql-runner` → update `SQL_RUNNER_INTERNAL_TOKEN` on `codearena-backend` (or support dual-token grace window during Stage 19.2E). For `mysql_sandbox_root_password`, update file and recreate ephemeral `mysql-sandbox` (zero persistent data to migrate!).

---

## 7. Remote Linux Server Requirements & Estimated Resources

| Tier | CPU | RAM | Disk | OS | Docker Engine |
|---|---|---|---|---|---|
| **Minimum (concurrency = 2)** | 2 vCPU | 2 GB | 20 GB SSD | Ubuntu 24.04 LTS / Debian 12 | Docker Engine >= 26.x + Compose v2 |
| **Recommended (headroom for 4 concurrent)** | 2–4 vCPU | 4 GB | 40 GB SSD | Ubuntu 24.04 LTS | Docker Engine >= 26.x + Compose v2 |

### Estimated Resource Usage at Concurrency = 2
- `mysql-sandbox`: ~220–420 MB RAM (capped `512 MB`), `<= 1.0` CPU, `tmpfs` <= `336 MB` max.
- `sql-runner`: ~180–280 MB RAM (capped `384 MB`), `<= 0.75` CPU, `tmpfs` <= `32 MB`.
- OS + Docker daemon + TLS/WireGuard: ~350–500 MB RAM.
- **Total typical footprint:** ~750 MB–1.2 GB RAM (fits comfortably on a 2 GB host; 4 GB recommended for OS buffer cache and burst safety).

### Network, Firewall, Backup & Logging Decisions
- **Firewall (UFW / cloud SG):** Default `deny incoming`; allow SSH (key-only, restricted IP) and private runner ingress (`443`/WireGuard UDP from **`codearena-backend` egress IP only**). **Never** open `3306` or raw `8081`.
- **TLS / Private Network:** Prefer WireGuard tunnel or same-region private VPC; if crossing the public internet between PaaS backend and Linux VM, terminate **mTLS / HTTPS** via Caddy/Nginx attached to `backend-to-runner`.
- **Backups:** **None required for `mysql-sandbox`** (100% ephemeral; canonical schemas/seeds live in TiDB `V13` tables). Back up only the deployment repo and secret recovery copy in a password manager/vault.
- **Logging:** Container log rotation (`10m × 3`). Never log `X-Sql-Runner-Token`, sandbox passwords, or full student query payloads in access logs.

---

## 8. Operational Safety

- **Health checks:** `mysqladmin ping` (10s interval) and authenticated `/internal/sql/health` (15s interval).
- **Restart behavior:** `restart: unless-stopped`; `sql-runner` waits for `mysql-sandbox` healthy.
- **Sandbox & orphan cleanup:** Every execution drops `u_<short_uuid>` and `sbx_<uuid>` in `finally`. In Stage 19.2D, the 60s `OrphanSandboxReaper` drops any leaked `sbx_*`/`u_*` older than `60s`.
- **Monitoring targets (future):** container CPU/RAM/restarts, `availableSlots`, `429` count, timeout count, cleanup failure count, MySQL connection count.
- **Resource exhaustion:** Semaphore rejects overflow immediately (`429` + `Retry-After: 2`); `max_connections=40` guarantees admin kill headroom; cgroup limits protect host OS.
- **Safe shutdown:** `docker compose down` sends `SIGTERM` with `stop_grace_period: 20s` (allowing active 2s queries to finish cleanly).
- **Incident response:**
  1. Immediately set **`SQL_RUNNER_ENABLED=false`** on `codearena-backend` (students get safe `503`).
  2. Run `docker compose down` on the remote host to destroy `tmpfs` and drop all ephemeral DBs/users.
  3. Rotate `sql_runner_internal_token` and `mysql_sandbox_root_password`.
  4. Review container logs (sanitized) before restarting.

---

## 9. Future Deployment & Verification Checklist (Do NOT Execute Yet)

### Remote Linux Preparation Commands (Future)
```bash
# On Ubuntu 24.04 LTS remote server ONLY:
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
# Allow runner TLS/WireGuard ONLY from codearena-backend IP:
# sudo ufw allow from <BACKEND_EGRESS_IP> to any port 443 proto tcp
sudo ufw enable

# Install Docker Engine + Compose plugin from official Docker apt repository
# Clone repo, generate secret files in sql-sandbox/secrets/ (chmod 600)
cd sql-sandbox
docker compose config        # Validate syntax without starting
docker compose up -d --build # Start isolated sandbox stack
docker compose ps            # Confirm both containers healthy
```

### Verification Checklist (Before Any `SQL_RUNNER_ENABLED=true`)
- [ ] `docker compose ps` shows both `mysql-sandbox` and `sql-runner` healthy.
- [ ] `ss -tulpn` confirms ports `3306` and `8081` are **not** listening on `0.0.0.0`.
- [ ] `docker exec mysql-sandbox` cannot reach internet, TiDB, or `169.254.169.254`.
- [ ] Real **S1–S16** security test matrix passes (Stage 19.2D).
- [ ] `V13` audited & applied on staging TiDB separately.
- [ ] `SQL_RUNNER_ENABLED=false` rollback verified.

### Rollback
1. Set `SQL_RUNNER_ENABLED=false` on `codearena-backend` (instant API-level disable → `503`).
2. `cd sql-sandbox && docker compose down` (wipes ephemeral `mysql-sandbox` `tmpfs` completely).
3. No TiDB schema rollback required because `sql-runner` never writes to TiDB.

---

## 10. Outstanding Risks & Stage 19.2D Prerequisites

1. **Real MySQL executor not implemented yet:** `sql-runner` still runs `UnavailableSqlSandboxExecutor` (intentional for Stage 19.2B/19.2C).
2. **Backend-to-runner TLS ingress proxy** (Caddy/Nginx or WireGuard) is documented here as a requirement and must be configured when the remote Linux host is provisioned.
3. **Secret file UID readability:** Compose standalone secret file ownership varies by host kernel/umask; confirm UID `10001` read access on first remote boot.
4. **Live validation pending:** `docker compose config` and container startup have **not** been executed because Docker is intentionally not installed on the Windows developer laptop.
5. **All safety flags remain disabled:** `SQL_RUNNER_ENABLED=false`, `JUDGE0_ENABLED=false`, `EXECUTION_QUEUE_WORKER_ENABLED=false`.
