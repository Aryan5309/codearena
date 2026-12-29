# Diagnostics Security Review

**Date:** 2026-12-29

---

## 1. Zero Arbitrary Code Execution Guarantee

| Surface | Execution Risk? | Control Implemented |
|---|---|---|
| Java (`JavaCompilerDiagnosticsService`) | **None** | In-process `ToolProvider.getSystemJavaCompiler()`; calls `JavacTask.parse()` + `analyze()` **only**. `generate()` is never called. No `ProcessBuilder`, no `Runtime.exec`, no classloader, no bytecode execution. |
| Java Annotation Processing | **None** | `-proc:none` explicitly disables annotation processors (which could otherwise execute code during compilation). |
| Java File System / Classpath Access | **None** | `ReadOnlyJdkOnlyFileManager` restricts reads solely to `StandardLocation.SYSTEM_MODULES` and `StandardLocation.PLATFORM_CLASS_PATH`, blocks `getFileForInput`, `getFileForOutput`, `getJavaFileForOutput`, and returns `null` from `getClassLoader`. |
| Java Source Filename Handling | **None** | Strict allowlist `^[A-Za-z_][A-Za-z0-9_]{0,63}\.java$`; path traversal inputs (e.g., `../../Evil.java`) fall back to `Main.java`. |
| Java Resource / DoS Exhaustion | **Mitigated** | `MAX_SOURCE_CHARS = 65_536`, `Semaphore(2)` fail-fast busy guard, bounded 2-thread daemon pool, `2.5 s` timeout with `future.cancel(true)`, max 50 diagnostics returned. |
| Java Error Message Leakage | **None** | Strips `mem:///`, Windows/POSIX filesystem paths (`[restricted-path]`), and truncates messages to 400 chars. |
| C, C++, Python | **None** | Pure in-browser `@lezer/*` LR parsers; zero subprocesses, zero server calls. |
| JavaScript | **None** | `acorn` + `@lezer/javascript` static AST parsing; zero `eval`, `new Function`, or Node execution (verified by side-effect test in `diagnostics.test.js`). |
| SQL | **None** | Pure in-browser `node-sql-parser/build/mysql.js` static AST parse; zero DB connection or query execution. |
| HTML & CSS | **None** | Pure in-browser `parse5` and `css-tree` parsers; live preview continues using `<iframe sandbox="" />` with scripts/network disabled. |

---

## 2. Rate Limiting & Exposure

- `GET /api/diagnostics/capabilities` returns only non-secret booleans/engine names/version/max size (never exposes paths, env vars, keys, or hosts).
- `POST /api/diagnostics/java` is public (so students can inspect code before signing in) and strictly rate-limited per client IP by `RateLimitFilter` via `RateLimitPolicy.DIAGNOSTICS_JAVA` (`30` requests / `60` seconds default).
- `@Valid` request validation enforces `@NotNull` and `@Size(max = 65_536)` before hitting `JavaCompilerDiagnosticsService` (oversized payloads return HTTP `400`).

---

## 3. Execution Flags & Platform Integrity

Confirmed untouched in `backend/src/main/resources/application.properties`:
- `judge0.enabled=${JUDGE0_ENABLED:false}`
- `app.execution.queue.worker-enabled=${EXECUTION_QUEUE_WORKER_ENABLED:false}`
- `app.sql-runner.enabled=${SQL_RUNNER_ENABLED:false}`

No secrets, env vars, authentication rules, XP rules, database records, or external compiler services were added or altered.

---

## 4. Residual Considerations

- **In-process JDK `javac` memory/CPU DoS:** Deeply nested generic type inference bombs could consume CPU until the 2.5 s timeout fires (`future.cancel(true)` interrupts thread cooperatively, though JDK `javac` does not check interruption at every internal phase). Mitigated by `Semaphore(2)`, 64 KB source cap, and 30 req/60 s IP rate limit; production JRE-only container (`eclipse-temurin:21-jre-alpine`) skips `javac` entirely.
- **No external third-party diagnostic API:** Zero student source code leaves the user's browser (except optional Java source sent to CodeArena's own `/api/diagnostics/java` endpoint when `javac` is available).
