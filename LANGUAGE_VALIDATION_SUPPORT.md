# Language Validation Support Matrix

**Date:** 2026-12-29

---

## 1. Engine Matrix (All 8 Supported Languages)

| # | Language | Primary Engine | Fallback / Secondary | Syntax Check | Semantic / Type Check | Warnings | Zero Code Execution |
|---|---|---|---|---|---|---|---|
| 1 | **Java** | `javax.tools.JavaCompiler` (`JavacTask.parse()` + `analyze()`, JDK 21) | `@lezer/java` LR parser + delimiter scanner | Yes (exact line & col) | **Yes** when JDK present (types, symbols, overrides, modifiers) | Yes (`-Xlint:empty,fallthrough,divzero,rawtypes,unchecked`) | Yes |
| 2 | **C** | `@lezer/cpp` (C syntax mode) + delimiter scanner | — | Yes (syntax, missing `;`, unmatched braces/parens, unclosed strings/comments) | No (no C compiler/preprocessor invoked) | None (conservative) | Yes |
| 3 | **C++** | `@lezer/cpp` LR parser + delimiter scanner | — | Yes (syntax, missing `;`, unmatched delimiters, unclosed literals) | No (no G++/Clang invoked) | None | Yes |
| 4 | **Python** | `@lezer/python` LR parser | — | Yes (Python 3 syntax + indentation/dedentation errors) | No (no Python interpreter invoked) | None | Yes |
| 5 | **JavaScript** | `acorn` (`ecmaVersion: 'latest'`, CommonJS + ESM retry) | `@lezer/javascript` recovery for multi-error display | Yes (syntax + early errors like duplicate `let`/`const`) | Lexical/early-error only (no runtime type checking) | None | Yes |
| 6 | **SQL (MySQL 8.0)** | `node-sql-parser/build/mysql.js` + quote/comment-aware statement splitter | — | Yes (exact multi-statement line & col offsets, unclosed quotes/comments) | No (zero DB connection; no live table/column validation) | None | Yes |
| 7 | **HTML5** | `parse5` WHATWG parser (`onParseError` + `sourceCodeLocationInfo` AST walk) | — | Yes (spec parse errors + unclosed non-void/non-optional elements) | Structural HTML5 checks | Yes (`img-missing-alt`, `duplicate-id`) | Yes |
| 8 | **CSS3** | `css-tree` W3C CSS Syntax Level 3 (`parseAtrulePrelude`, `parseRulePrelude`, `parseValue`) + brace/comment scanner | — | Yes (malformed rules, empty declaration values, invalid syntax, unclosed `{`/`/*`) | Syntax-level only | Yes (`css-empty-rule`) | Yes |

---

## 2. Diagnostic Category Distinction

Every normalized diagnostic includes explicit `severity` (`error`, `warning`, `info`) and `errorType` (`syntax`, `compilation`, `warning`, `style`, `runtime`), clearly rendered in `DiagnosticsPanel.jsx` and CodeMirror tooltips:

- **Syntax Errors (`error` / `syntax`):** Red wavy underline; blocks Run & Submit.
- **Compilation Errors (`error` / `compilation`):** Red wavy underline (Java `javac` incompatible types, unresolved symbols, etc.); blocks Run & Submit.
- **Warnings (`warning` / `warning`):** Amber wavy underline (e.g., Java raw types, HTML missing `alt` / duplicate `id`, CSS empty rule); **never** blocks Run or Submit.
- **Style / Info (`info` / `style`):** Sky underline; **never** blocks execution.
- **Runtime Errors (`runtime`):** Only emitted by actual execution results (currently unavailable while execution flags remain `false`); never fabricated by static parsers.

---

## 3. Problem-Aware & Starter-Template Support

- All 8 default starter templates from `editorConfig.js` are verified to produce **0 blocking errors** (`diagnostics.test.js`).
- Java diagnostics accept problem-provided `fileName` and `requiredClass` (`BankAccount.java`, multi-class `Main.java` with non-public helper classes, etc.) rather than assuming every Java problem uses a single `Main` class.
- JavaScript automatically supports both CommonJS (`'use strict'; const fs = require('fs');` used by CodeArena's starter template) and ES modules (`import`/`export`).
- HTML automatically chooses `parse5.parse()` for full `<!DOCTYPE html>` / `<html>` documents and `parse5.parseFragment()` for snippet exercises, and skips SVG/MathML namespaces when checking unclosed HTML end tags.
- C-family missing-`;` errors trim trailing whitespace from the previous sibling node so the underline snaps cleanly onto the offending statement line (e.g., `int n = 42` on line 3 instead of `return 0;` on line 4), while Python indentation errors remain anchored on the under-indented body line (line 2).

---

## 4. Exact Honest Limitations

1. **Java on JRE-only Production Containers:** `backend/Dockerfile` deploys `eclipse-temurin:21-jre-alpine`, which has no `javac`. Production falls back cleanly to `@lezer/java` (syntax-only) until a JDK image or dedicated isolated diagnostic service is opted into.
2. **C and C++:** `@lezer/cpp` validates grammar syntax only (no preprocessor macro expansion, header resolution, C-vs-C++ keyword separation, or template type checking). GCC/Clang are deliberately **not** run via `ProcessBuilder` on the application server due to untrusted-input `#include` file-read and DoS risks.
3. **Python & JavaScript:** Syntax/indentation/early-error checks only — no runtime `NameError`/`TypeError`, Node module resolution, or TypeScript checking.
4. **SQL:** MySQL syntax validation only — does not validate table/column names or types against challenge schemas.
5. **HTML & CSS:** Does not verify external URLs or emulate browser rendering/layout; does not flag vendor-specific or bleeding-edge CSS properties via `css-tree` lexer to avoid false positives.
