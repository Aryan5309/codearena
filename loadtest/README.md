# CodeArena Stage 17.5B — Local Mocked Load-Test Suite

> **Safety:** Never point these scripts at live OnlineCompiler API keys or production TiDB.

## 1. Start Mock Provider

```powershell
# Normal profile matching OnlineCompiler Free tier (4 concurrent, 60 RPM)
$env:PORT="9090"; $env:MAX_CONCURRENCY="4"; $env:MAX_RPM="60"; $env:LATENCY_MS="250"; $env:MODE="normal"
node loadtest/mock-judge0-server.mjs
```

Supported modes: `normal`, `429`, `5xx`, `slow`, `timeout`.

## 2. Start Backend Against Non-Production DB + Mock Provider

```powershell
$env:JUDGE0_ENABLED="true"
$env:ONLINECOMPILER_BASE_URL="http://127.0.0.1:9090"
$env:ONLINECOMPILER_API_KEY="local-mock-key-only"
$env:EXECUTION_PROVIDER_MAX_CONCURRENCY="4"
$env:EXECUTION_PROVIDER_MAX_SUBMIT_CONCURRENCY="3"
$env:EXECUTION_PROVIDER_MAX_RUN_CONCURRENCY="2"
$env:EXECUTION_PROVIDER_MAX_RPM="50"
```

## 3. Run k6 Scenarios

```powershell
k6 run -e BASE_URL=http://localhost:8080 -e SCENARIO=run_burst -e JWT_TOKENS="t1,t2,..." loadtest/k6-50-users.js
k6 run -e BASE_URL=http://localhost:8080 -e SCENARIO=submit_burst -e JWT_TOKENS="t1,t2,..." loadtest/k6-50-users.js
k6 run -e BASE_URL=http://localhost:8080 -e SCENARIO=mixed -e JWT_TOKENS="t1,t2,..." loadtest/k6-50-users.js
k6 run -e BASE_URL=http://localhost:8080 -e SCENARIO=duplicate_idempotency -e JWT_TOKENS="t1,t2,..." loadtest/k6-50-users.js
```

Repeat `provider_429`, `provider_5xx_slow`, and `worker_restart` (kill & restart backend mid-drain) after resetting the mock via `POST http://127.0.0.1:9090/__reset`.

## 4. Reconcile Provider & DB Integrity

```powershell
node loadtest/reconcile-report.mjs http://127.0.0.1:9090
```
