# CodeArena — Real-Time Code Diagnostics Architecture

**Date:** 2026-12-29  
**Scope:** Local implementation and verification only (no production changes, execution flags remain disabled).

---

## 1. Existing Editor Audit

- **Editor Framework:** Centralized CodeMirror 6 wrapper (`frontend/src/components/editor/CodeEditor.jsx`, `@uiw/react-codemirror` `^4.25.14`), reused across all three workspaces:
  1. `ProblemWorkspacePage.jsx` + `CodeEditorPane.jsx` (Java, C, C++, Python, JavaScript).
  2. `SqlWorkspacePage.jsx` + `SqlEditorPane.jsx` (MySQL 8.0 SQL challenges).
  3. `PracticalFrontendWorkspace.jsx` (HTML5 and CSS3 practical exercises).
- **Pre-installed Parsers:** `@lezer/java`, `@lezer/cpp`, `@lezer/python`, `@lezer/javascript`, and `@codemirror/lint` (transitive).
- **Added Pure-JS Browser Dependencies (0 vulnerabilities):**
  - `@codemirror/lint` (`6.9.8`, promoted to direct dependency)
  - `acorn` (`8.19.2`)
  - `parse5` (`8.1.1`)
  - `css-tree` (`3.2.1`)
  - `node-sql-parser` (`5.4.0` — strictly importing `build/mysql.js` lazily)
- **Production Runtime Discovery (`backend/Dockerfile`):** Runtime container uses `eclipse-temurin:21-jre-alpine` (**JRE-only**), where `ToolProvider.getSystemJavaCompiler()` returns `null`. Consequently, Java uses a **layered hybrid architecture** that degrades gracefully to client-side `@lezer/java` on JRE-only or offline environments while delivering full JDK 21 `javac` compilation checks wherever a JDK is present.
- **No Second Editor:** CodeMirror 6 was upgraded in place using `@codemirror/lint` (`lintGutter`, `setDiagnostics`, custom wavy error/warning/info themes, and `goToPosition(line, column)` on the forwarded `ref`).

---

## 2. Layered Data Flow

```text
Student types in CodeEditor (CodeMirror 6)
  │
  ├─► useCodeDiagnostics (350 ms debounce, instant on mount/language switch)
  │     ├─► Monotonic versionRef + AbortController (ignores stale responses)
  │     ├─► Bounded LRU-like cache (60 entries keyed by lang/file/class/hash/length)
  │     ├─► Layer 1 (All 8 languages): syntaxCheckers.js (lazy-loaded real parsers)
  │     │     └─► Java, C, C++ (@lezer/* + delimiter scanner)
  │     │     └─► Python (@lezer/python)
  │     │     └─► JavaScript (acorn + @lezer/javascript multi-error recovery)
  │     │     └─► SQL (node-sql-parser/build/mysql.js + statement offset splitter)
  │     │     └─► HTML (parse5 onParseError + AST unclosed tag & a11y checks)
  │     │     └─► CSS (css-tree onParseError + AST empty/raw/brace checks)
  │     │
  │     └─► Layer 2 (Java only, when GET /api/diagnostics/capabilities reports JDK):
  │           └─► POST /api/diagnostics/java (in-process javac parse + analyze)
  │                 └─► Replaces syntax result ONLY if response version == active version
  │
  ├─► CodeEditor.jsx syncs diagnostics via setDiagnostics(view.state, ...)
  ├─► DiagnosticsPanel.jsx shows counts, engine badge, click/keyboard jump-to-location
  └─► validationGate.js (computeExecutionGateState) gates Run, Submit, and Ctrl+Enter
```

---

## 3. Files Created & Modified

### Backend (Optional In-Process Java 21 Compiler Diagnostics)
- New: `backend/src/main/java/com/codearena/dto/JavaDiagnosticsDtos.java`
- New: `backend/src/main/java/com/codearena/service/JavaCompilerDiagnosticsService.java`
- New: `backend/src/main/java/com/codearena/controller/DiagnosticsController.java`
- New tests: `backend/src/test/java/com/codearena/service/JavaCompilerDiagnosticsTest.java`, `backend/src/test/java/com/codearena/controller/DiagnosticsControllerWebMvcTest.java`
- Modified: `SecurityConfig.java` (permitted `GET /api/diagnostics/capabilities` and `POST /api/diagnostics/java`), `RateLimitProperties.java` (`diagnosticsJava`: 30 req / 60 s per IP), `RateLimitingService.java`, `RateLimitFilter.java`.

### Frontend
- New: `frontend/src/utils/diagnostics/diagnosticTypes.js`
- New: `frontend/src/utils/diagnostics/syntaxCheckers.js`
- New: `frontend/src/utils/diagnostics/validationGate.js`
- New: `frontend/src/utils/diagnostics/diagnosticsService.js`
- New: `frontend/src/utils/diagnostics/staleGuard.js`
- New: `frontend/src/hooks/useCodeDiagnostics.js`
- New: `frontend/src/components/editor/DiagnosticsPanel.jsx`
- New test: `frontend/src/utils/diagnostics.test.js`
- Modified: `frontend/package.json` / `package-lock.json`, `CodeEditor.jsx`, `CodeEditorPane.jsx`, `ProblemWorkspacePage.jsx`, `SqlEditorPane.jsx`, `SqlWorkspacePage.jsx`, `PracticalFrontendWorkspace.jsx`.

---

## 4. Performance & Bundle Impact

- Dynamic `import()` keeps all heavy parsers lazy-loaded outside the main bundle:
  - `index.js`: `45.50 kB` (0 KB added to Landing/Home/Auth/Admin).
  - `ProblemWorkspacePage.js`: `74.54 kB` (`+0.95 kB` vs. prior build).
  - `SqlWorkspacePage.js`: `19.81 kB` (`+0.71 kB` vs. prior build).
  - Lazy parser chunks: `acorn` (`35.68 kB` gzip), `parse5` (`44.65 kB` gzip), `css-tree` (`56.38 kB` gzip), `mysql` (`59.85 kB` gzip).
- Hard input cap: **65,536 characters (64 KB)** on both client and backend.
- Diagnostics debounce: **350 ms** during typing, **0 ms** on initial load/language switch.
- Stale-response elimination: monotonic `versionRef` + `AbortController` + pure `shouldApplyDiagnosticResult`.
