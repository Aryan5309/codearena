# Diagnostics Root Cause and Fix

**Scope:** Local workspace only (`c:\Users\aryan\Documents\codearena`). Not committed, not pushed, and not deployed to live production.

## 1. Exact Reproduction (Before Fix)

Input inside `Main.main`:

```java
import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        h

        // write your Java 21 solution here
    }
}
```

### Observed Failure (Before Fix)
- **Reported location:** `Line 8, Column 44` (offset `184..185`, character `"e"` at the end of `// write your Java 21 solution here`)
- **Reported message:** `Missing ';' or invalid syntax after "ur Java 21 solution here".`
- **Actual error location:** `Line 6, Column 9` (offset `139..140`, identifier `"h"`)

## 2. Root Cause Analysis

Inspecting the real `@lezer/java` CST produced for the buffer revealed two compounding bugs:

1. **Lezer attaches skipped trivia (`whitespace` + `LineComment`/`BlockComment`) inside preceding node spans:**
   ```text
   ExpressionStatement [139..190] L6-L9
     Identifier [139..190] L6-L9 "h\n\n        // write your Java 21 solution here\n"
       LineComment [150..185] L8-L8 "// write your Java 21 solution here"
     ⚠ [190..190] L9-L9 ""
   ```
   The zero-width error node `⚠` was inserted right before `}` on line 9, while `prevSibling` (`Identifier`) ended at offset `190` — AFTER the comment on line 8.

2. **`syntaxCheckers.js` sliced `prevSibling` without stripping comments/trivia:**
   - `describeLezerError()` called `code.slice(prevSibling.from, prevSibling.to).trim()` and `.slice(-24)`, extracting `"ur Java 21 solution here"` directly from the comment.
   - `analyzeWithLezer()` snapped the zero-width error backwards only past trailing whitespace, stopping at the final character `e` of `// write your Java 21 solution here` on line 8.

### Additional Related Bugs Found During 8-Language Audit
- **Java (`int x = 5` before `// comment` or `/* block comment */`):** `prevSibling` of `⚠` was the `LineComment` node itself, blaming line 8 / line 5 instead of line 6 / line 3.
- **Java (`int = 5;`):** zero-width snap moved error onto `t` in `int` (`Col 12`) instead of `=` (`Col 13`).
- **C / C++ (`h` before `// comment` and `return 0;`):** `@lezer/cpp` swallowed both `LineComment` and `return 0` inside `Identifier`, emitting errors on `return` (lines 7/8) instead of `h` (lines 4/5).
- **C / C++ (`int x = 5\nprintf("%d\n", x);` false negative):** `@lezer/cpp` parsed `5\n    printf` as a `UserDefinedLiteral` callee inside a `CallExpression`, reporting 0 errors despite the missing semicolon.
- **C / C++ (`printf("hi")` before `}` and comment):** `@lezer/cpp` wrapped the function body in `Declaration -> InitDeclarator -> InitializerList`, reporting `Invalid syntax in declaration.` at `}` instead of missing `;` on `printf("hi")`.
- **SQL (`WHERE\n-- comment here`):** `splitSqlStatements()` left trailing `-- comment` inside `stmt.text`, causing `node-sql-parser` to report `end of input found` on line 4 (`-- comment here`) with a raw Peggy expected-token list.
- **CSS (`color: red\n  /* comment */\n  background: blue;`):** `css-tree` spanned the `Raw` declaration error across multiple lines through the comment into `background: blue;`.

## 3. Fixes Applied

File modified: [`frontend/src/utils/diagnostics/syntaxCheckers.js`](frontend/src/utils/diagnostics/syntaxCheckers.js)

1. Added `inspectCFamilyCodeSpan(code, from, to, language)` — a character-state scanner (respecting strings, char literals, Java text blocks, `//`, and `/* ... */`) that returns `firstCodeStart`, `lastCodeEnd`, `onlyTrivia`, and comment-free `cleanText`.
2. Added `isCommentNodeName()` and `getLeadingIdentifierRange()`.
3. Updated `analyzeWithLezer()` for C-family languages (`java`, `c`, `cpp`):
   - Re-anchors errors swallowed inside `Identifier` / `TypeIdentifier` / `FieldIdentifier` onto the leading identifier token with `Invalid <Lang> statement. Check the variable, type, or semicolon.`.
   - Detects `CallExpression` with `Number`, `String`, `CharLiteral`, or whitespace-separated `UserDefinedLiteral` callee in C/C++ as missing `;`.
   - Re-anchors C/C++ `Declaration -> InitDeclarator -> InitializerList` missing-`;` errors before `}` onto the last non-comment statement.
   - Walks backwards past `LineComment` / `BlockComment` siblings and trims trailing comments/whitespace when snapping zero-width or comment-separated errors; preserves same-line missing-identifier positioning for cases like `int = 5;` (highlights `=` at `Line 3, Column 13`).
   - Trims `near` snippets to the offending line so messages never include trailing closing braces (`= 5; } }`).
4. Updated `splitSqlStatements()` to strip trailing SQL comments (`--`, `#`, `/* ... */`) from `stmt.text` while keeping `startOffset` intact, and added `formatSqlErrorMessage()` to replace verbose Peggy dumps with concise student-friendly text.
5. Updated `analyzeCss()` to clamp multiline `Declaration` raw-value errors containing `:` to the offending first line with `Missing ";" or invalid value for CSS property "<prop>".`.

## 4. Verified Result (After Fix)

- **Exact screenshot repro (Node + Chrome `1440×900` & `390×844`):**
  - **Location:** `Line 6, Column 9` (offset `139..140`, exact span of `"h"`)
  - **Message:** `Invalid Java statement. Check the variable, type, or semicolon.`
  - **Line 8 comment:** untouched, no error marker, not referenced in message.
- **Automated unit tests:** `124/124` passing (`0` failed) via `npm.cmd run test:unit` in `frontend/`.
