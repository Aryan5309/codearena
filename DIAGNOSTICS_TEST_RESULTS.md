# CodeArena Diagnostics — Test Results

**Date:** 2026-12-29

---

## 1. Summary Table

| Suite | Command | Result | Duration |
|---|---|---|---|
| Backend full Maven suite (53 classes) | `Set-Location backend; .\mvnw.cmd test` | **243 / 243 passed** (`0` failures, `0` errors, `0` skipped) | `05:32 min` |
| Backend diagnostics targeted suite (after extracting nested WebMvc test) | `Set-Location backend; .\mvnw.cmd test "-Dtest=DiagnosticsControllerWebMvcTest,JavaCompilerDiagnosticsTest"` | **7 / 7 passed** (`DiagnosticsControllerWebMvcTest`: 1/1, `JavaCompilerDiagnosticsTest`: 6/6) | `18.238 s` |
| Frontend unit tests | `Set-Location frontend; npm.cmd run test:unit` | **118 / 118 passed** (`0` failures; 12 new diagnostic tests) | `1,091 ms` |
| Frontend lint | `Set-Location frontend; npm.cmd run lint` | **0 errors, 13 warnings** (0 new warnings added) | `447 ms` |
| Frontend production build | `Set-Location frontend; $env:VITE_API_BASE_URL="https://example.invalid"; npm.cmd run build` | **Passed** (`exit 0`; lazy parser chunks verified) | `1.97 s` |

---

## 2. Backend Tests (`JavaCompilerDiagnosticsTest` & `DiagnosticsControllerWebMvcTest`)

- `validJavaCodeProducesZeroErrors` — Passed (`JAVAC_IN_PROCESS`, 0 errors).
- `detectsSyntaxAndSemanticCompilationErrorsWithAccurateLocations` — Passed (line 3 missing `;` syntax error; line 3 incompatible types compilation error; line 4 unresolved symbol compilation error).
- `supportsNonMainPublicClassAndCompilerWarnings` — Passed (`BankAccount.java` compiles cleanly with 0 errors and emits raw-type compiler warning).
- `neverExecutesUntrustedJavaCodeAndSanitizesFileNames` — Passed (`../../Evil.java` sanitized to `Main.java`; `static` file-write & `System.exit(42)` never executed).
- `degradesGracefullyWhenSystemJavaCompilerIsUnavailable` — Passed (JRE-only `null` compiler returns `available = false`, `JAVAC_UNAVAILABLE`).
- `rejectsOversizedSourceCode` — Passed (`65,537` chars throws `IllegalArgumentException`).
- `DiagnosticsControllerWebMvcTest.capabilitiesAndAnalyzeEndpointsArePublicAndValidated` — Passed (`GET /api/diagnostics/capabilities` 200, `POST /api/diagnostics/java` 200 with compilation error, oversized payload 400).

---

## 3. Frontend Tests (`frontend/src/utils/diagnostics.test.js` — 12/12 Passed)

1. All 8 default starter templates (`c`, `cpp`, `java`, `python`, `javascript`, `sql`, `html`, `css`) produce `0` blocking errors.
2. Java (`@lezer/java`): valid passes; missing `;` + unmatched `{` detected with line/col; resolves cleanly after edit.
3. C (`@lezer/cpp` C mode): valid passes; missing `;` snapped accurately to line 3; unclosed `/*` comment caught on line 3.
4. C++ (`@lezer/cpp`): valid STL code passes; invalid expression syntax caught on line 3.
5. Python (`@lezer/python`): valid passes; missing indentation caught on line 2; missing `:` caught.
6. JavaScript (`acorn` + `@lezer/javascript`): CommonJS & ESM pass; multi-error recovery catches syntax error at line 1, col 11; side-effect check confirms zero execution.
7. SQL (`node-sql-parser/build/mysql.js`): valid multi-line query passes; `SELECT * FORM courses;` in statement #2 reports exact line 4, col >= 10; unclosed string caught.
8. HTML (`parse5`): valid HTML5 with optional `</p>` passes with 0 issues; unclosed `<span>` emits blocking error on line 2; missing `alt` emits non-blocking warning on line 4.
9. CSS (`css-tree`): valid CSS3 passes; empty property value (line 2), malformed declaration (line 3), unclosed `{` (line 6) emit blocking errors; empty rule block (line 5) emits non-blocking warning.
10. Oversized input (> 65,536 chars) triggers `size-guard` gracefully.
11. Stale response guard (`shouldApplyDiagnosticResult`) rejects mismatched versions and aborted requests.
12. Centralized `computeExecutionGateState` enforces errors, pending state, warnings-only non-blocking behavior, unsupported language, disabled execution flags (both coding and SQL), and run-only vs submit-paused state.

---

## 4. Issues Caught & Resolved During Verification

1. **Nested WebMvc test discovery:** Surefire ignored nested `static class DiagnosticsControllerWebMvcTest`; extracted to top-level `DiagnosticsControllerWebMvcTest.java` and executed directly (`7/7` passed).
2. **Import path bug in `diagnosticsService.js`:** Fixed `../api` → `../../services/api`.
3. **Missing `EditorSelection` import source in `CodeEditor.jsx`:** Moved from `@codemirror/view` to `@codemirror/state`.
4. **Python indentation line-snap bug:** Restricted zero-width previous-line snapping to `cFamily` languages so Python `IndentationError` remains anchored on line 2.
5. **C-family trailing whitespace in `@lezer/cpp` `prevSibling.to`:** Trimmed trailing whitespace before computing line/column so missing `;` underlines line 3 (`int n = 42`) cleanly instead of line 4 (`return 0;`).

---

## 5. Not Executed in This Session

- Playwright E2E suite (`editor-qa.spec.js`) and live mobile/desktop browser visual screenshot verification against running local servers (not launched in this session).
- Live production deployment or JRE-only container runtime smoke test (simulated in unit test via `new JavaCompilerDiagnosticsService(null)`).
