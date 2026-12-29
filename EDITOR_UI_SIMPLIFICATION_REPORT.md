# Editor UI Simplification Report

**Scope:** Local workspace only (`c:\Users\aryan\Documents\codearena`). Not committed, pushed, or deployed.

## Goal

Remove internal parser, library, JDK compiler availability, fallback, encoding, and spacing details from student-facing editor chrome so students see only actionable diagnostic information.

## Removed from Student-Facing UI

| Removed Item | Previous Location |
|---|---|
| `Java Syntax Parser (@lezer/java)` and all engine chips | `DiagnosticsPanel.jsx` header + `CodeEditor.jsx` status bar |
| Expanded scope banner (`Syntax-only fallback. When the JDK compiler service is available...`) | `DiagnosticsPanel.jsx` expanded view |
| `JDK compiler diagnostics unavailable...` / `Compiler service unreachable...` notice banners | `DiagnosticsPanel.jsx` + `useCodeDiagnostics.js` |
| Technical category chips (`SYNTAX`, `COMPILATION`, `STYLE`) | `DiagnosticsPanel.jsx` problem rows |
| Hover tooltip `source` library tags (`lezer`, `acorn`, `ruff-wasm`, `node-sql-parser`, `parse5-ast`, `css-tree`) | `CodeEditor.jsx` lint tooltip |
| `UTF-8` label | `CodeEditor.jsx` status bar |
| `Spaces: 2` / `Spaces: 4` labels | `CodeEditor.jsx` status bar |

## Resulting Minimal Interface

### Header Bar (`Problems`)
- `Problems` label
- Error count badge (`0`, `1`, ...)
- Warning count badge (shown **only** when `warningCount > 0`)
- Status text:
  - While checking: `Checking code...`
  - Clean buffer: `No syntax errors found.`

### Problem Row (Click-to-Jump Preserved)
```text
ERROR · Line 6, Column 9
Invalid Java statement. Check the variable, type, or semicolon.
```
- Clicking any row moves the CodeMirror cursor to `(line, column)` and scrolls it into view.
- Auto-expands when `errorCount > 0`; compact height (`max-h-[128px]` compact / `max-h-[150px]` default).

### Status Bar (`CodeEditor.jsx`)
- Retains only student-useful controls: `Ln X, Col Y`, clickable error/warning counters (`F8 Next`), and `Inline` toggle (desktop).

## Files Updated
- [`frontend/src/components/editor/DiagnosticsPanel.jsx`](frontend/src/components/editor/DiagnosticsPanel.jsx)
- [`frontend/src/components/editor/CodeEditor.jsx`](frontend/src/components/editor/CodeEditor.jsx)
- [`frontend/src/hooks/useCodeDiagnostics.js`](frontend/src/hooks/useCodeDiagnostics.js)
- [`frontend/src/components/workspace/CodeEditorPane.jsx`](frontend/src/components/workspace/CodeEditorPane.jsx) (removed unused `engineLabel` prop)
- [`frontend/src/components/sql/SqlEditorPane.jsx`](frontend/src/components/sql/SqlEditorPane.jsx) (removed unused `engineLabel` prop)
- [`frontend/src/components/editor/PracticalFrontendWorkspace.jsx`](frontend/src/components/editor/PracticalFrontendWorkspace.jsx) (removed unused `engineLabel` prop)

## Audit Verification
- Grep across all `frontend/src/components/**/*.jsx` for `engineLabel`, `scopeNote`, `@lezer`, `ruff-wasm`, `UTF-8`, `Spaces:`, `JAVAC_UNAVAILABLE`, `Java Syntax Parser`, `Syntax-only fallback`: **0 matches**.
- Verified visually in Google Chrome at `1440×900` and `390×844` — zero forbidden strings rendered.
