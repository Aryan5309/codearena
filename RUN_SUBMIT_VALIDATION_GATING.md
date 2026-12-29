# Run & Submit Validation Gating

**Date:** 2026-12-29

---

## 1. Centralized Source of Truth

All Run and Submit gating flows through a single pure helper: `computeExecutionGateState` in `frontend/src/utils/diagnostics/validationGate.js`.

Both UI buttons (desktop header & mobile bottom bar), the `Ctrl+Enter` keyboard shortcut inside `CodeEditor.jsx`, and the imperative click handlers (`handleRunCode`, `handleSubmitSolution`, `handleExecute`) consult `gateState`, making diagnostics impossible to bypass via keyboard shortcut, mobile tab, or stale render state.

---

## 2. Gating Decision Matrix

| Condition | Run Disabled? | Submit Disabled? | Reason Shown |
|---|---:|---:|---|
| Practical HTML / CSS exercise (`isPractical`) | Hidden (N/A) | Hidden (N/A) | Uses sandboxed preview & checklist instead of judge |
| Unsupported language | **Yes** | **Yes** | `Language "<lang>" is not supported for execution.` |
| Empty / whitespace-only editor | **Yes** | **Yes** | `Write code in the editor before running or submitting.` |
| Diagnostics still pending (debouncing / in-flight) | **Yes** | **Yes** | `Waiting for real-time code diagnostics to finish...` |
| Blocking errors (`errorCount > 0`) | **Yes** | **Yes** | `Fix N blocking error(s) before running or submitting.` |
| Warnings / info only (`errorCount === 0`, `warningCount > 0`) | **No** (if exec ready) | **No** (if exec ready) | Warnings remain visible but do not block execution |
| Backend execution disabled (`runSupported === false` / `sqlExecutionEnabled === false`) | **Yes** | **Yes** | Explicit unavailable reason (even when code passes diagnostics!) |
| Sample runs enabled, submission queue paused (`runSupported === true`, `submitSupported === false`) | **No** | **Yes** | Run allowed; Submit stays disabled |
| Execution already in progress (`isExecuting` or `activeJob`) or `authLoading` | **Yes** | **Yes** | `Code execution is already in progress.` / `Verifying session...` |

---

## 3. Wired Workspaces

- **`ProblemWorkspacePage.jsx` + `CodeEditorPane.jsx`:** Gates desktop header `Run`/`Submit`, mobile bottom `Run Code`/`Submit Solution`, `CodeEditor` `Ctrl+Enter`, `handleRunCode`, and `handleSubmitSolution`.
- **`SqlWorkspacePage.jsx` + `SqlEditorPane.jsx`:** Gates `Run`, `Submit`, `Ctrl+Enter`, and `handleExecute(action)`. Footer displays the active validation block reason when errors exist, or `"SQL execution is disabled in this environment — drafts save locally."` when syntax is clean and `SQL_RUNNER_ENABLED=false`.
- **`PracticalFrontendWorkspace.jsx`:** Continues to show zero fake Run/Submit judge buttons; renders live HTML5/CSS3 diagnostics alongside the locked `<iframe sandbox="" />` preview.

---

## 4. Honest Execution Flag Status

Verified in `backend/src/main/resources/application.properties`:
- `judge0.enabled=${JUDGE0_ENABLED:false}`
- `app.execution.queue.worker-enabled=${EXECUTION_QUEUE_WORKER_ENABLED:false}`
- `app.sql-runner.enabled=${SQL_RUNNER_ENABLED:false}`

Even when a student's code passes diagnostics with `0` errors, the Problems panel explicitly states **`Checks passed · Live execution disabled`**, and Run/Submit remain disabled.

---

## 5. Automated Verification

Covered by `frontend/src/utils/diagnostics.test.js` (`Centralized Run/Submit gate enforces errors, pending, unsupported language, warnings, and unavailable execution`), testing all 8 scenarios above (all passing).
