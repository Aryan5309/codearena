import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { DEFAULT_EXECUTION_CAPABILITIES, LANGUAGE_CONFIGS } from './editorConfig.js';
import { MAX_SOURCE_CHARS } from './diagnostics/diagnosticTypes.js';
import { analyzeCodeSyntax } from './diagnostics/syntaxCheckers.js';
import { computeExecutionGateState } from './diagnostics/validationGate.js';
import { shouldApplyDiagnosticResult } from './diagnostics/staleGuard.js';

const RUFF_WASM_BYTES = fs.readFileSync(
  new URL('../../node_modules/@astral-sh/ruff-wasm-web/ruff_wasm_bg.wasm', import.meta.url),
);

test('all 8 default starter templates produce zero blocking errors', async () => {
  const langs = ['c', 'cpp', 'java', 'python', 'javascript', 'sql', 'html', 'css'];
  for (const lang of langs) {
    const starter = LANGUAGE_CONFIGS[lang].defaultStarterCode;
    const res = await analyzeCodeSyntax(lang, starter);
    const errors = res.diagnostics.filter((d) => d.severity === 'error');
    assert.equal(
      errors.length,
      0,
      `Starter template for ${lang} should have 0 errors, got: ${JSON.stringify(errors)}`,
    );
  }
});

test('Java (@lezer/java): valid code passes, invalid syntax & unmatched braces caught with line/col', async () => {
  const valid = await analyzeCodeSyntax(
    'java',
    `import java.util.*;
public class Main {
    public static void main(String[] args) {
        int a = 10;
        System.out.println(a);
    }
}`,
  );
  assert.equal(valid.diagnostics.filter((d) => d.severity === 'error').length, 0);

  const invalid = await analyzeCodeSyntax(
    'java',
    `public class Main {
    public static void main(String[] args) {
        int x = 5
        System.out.println(x);
}`,
  );
  const errs = invalid.diagnostics.filter((d) => d.severity === 'error');
  assert.ok(errs.length >= 2, `Expected missing semicolon + unclosed brace, got ${JSON.stringify(errs)}`);
  assert.ok(errs.some((e) => e.code === 'unclosed-delimiter' && e.line === 1));
  assert.ok(errs.some((e) => e.line >= 3 && /;|syntax/i.test(e.message)));

  // Error resolution after editing
  const fixed = await analyzeCodeSyntax(
    'java',
    `public class Main {
    public static void main(String[] args) {
        int x = 5;
        System.out.println(x);
    }
}`,
  );
  assert.equal(fixed.diagnostics.filter((d) => d.severity === 'error').length, 0);
});

test('C (@lezer/cpp C mode): valid code passes, missing semicolon and unclosed comment caught', async () => {
  const ok = await analyzeCodeSyntax(
    'c',
    `#include <stdio.h>
int main(void) {
    int n = 42;
    printf("%d\\n", n);
    return 0;
}`,
  );
  assert.equal(ok.diagnostics.length, 0);

  const missingSemi = await analyzeCodeSyntax(
    'c',
    `#include <stdio.h>
int main(void) {
    int n = 42
    return 0;
}`,
  );
  assert.ok(missingSemi.diagnostics.some((d) => d.line === 3), `Expected missing ';' on line 3, got ${JSON.stringify(missingSemi.diagnostics)}`);

  const unclosedComment = await analyzeCodeSyntax(
    'c',
    `#include <stdio.h>
int main(void) {
    /* unclosed comment
    return 0;
}`,
  );
  assert.ok(unclosedComment.diagnostics.some((d) => d.code === 'unclosed-comment' && d.line === 3));
});

test('C++ (@lezer/cpp): valid STL code passes, syntax errors caught accurately', async () => {
  const ok = await analyzeCodeSyntax(
    'cpp',
    `#include <iostream>
#include <vector>
using namespace std;
int main() {
    vector<int> v = {1, 2, 3};
    cout << v.size() << "\\n";
    return 0;
}`,
  );
  assert.equal(ok.diagnostics.length, 0);

  const bad = await analyzeCodeSyntax(
    'cpp',
    `#include <iostream>
int main() {
    int a = (1 + 2;
    std::cout << a;
    return 0;
}`,
  );
  assert.ok(bad.diagnostics.some((d) => d.line === 3));
});

test('Python (@lezer/python): valid code passes, syntax & indentation errors detected', async () => {
  const ok = await analyzeCodeSyntax(
    'python',
    `def add(a, b):
    return a + b

print(add(2, 3))
`,
  );
  assert.equal(ok.diagnostics.length, 0);

  const badIndent = await analyzeCodeSyntax(
    'python',
    `def greet():
print("hi")
`,
  );
  assert.ok(badIndent.diagnostics.length >= 1);
  assert.match(badIndent.diagnostics[0].message, /indent|syntax/i);
  assert.equal(badIndent.diagnostics[0].line, 2);

  const badColon = await analyzeCodeSyntax(
    'python',
    `if True
    print(1)
`,
  );
  assert.ok(badColon.diagnostics.length >= 1);
  assert.ok(badColon.diagnostics[0].line <= 2);
});

test('JavaScript (Acorn + @lezer/javascript): valid CommonJS/ESM passes, multiple errors caught, zero execution', async () => {
  const okCjs = await analyzeCodeSyntax(
    'javascript',
    `'use strict';
const fs = require('fs');
const sum = (a, b) => a + b;
console.log(fs.readFileSync(0, 'utf8').length, sum(1, 2));
`,
  );
  assert.equal(okCjs.diagnostics.length, 0);

  const okEsm = await analyzeCodeSyntax(
    'javascript',
    `export const greet = (name) => \`Hello \${name}\`;`,
  );
  assert.equal(okEsm.diagnostics.length, 0);

  const multiErr = await analyzeCodeSyntax(
    'javascript',
    `const a = ;
const b = 2;
const b = 3;
function broken( {
  return 1;
}`,
  );
  assert.ok(multiErr.diagnostics.length >= 1);
  assert.equal(multiErr.diagnostics[0].line, 1);
  assert.equal(multiErr.diagnostics[0].column, 11);

  // Security: syntax check MUST NOT execute JS side effects
  globalThis.__codearenaDiagExecCheck = false;
  await analyzeCodeSyntax('javascript', 'globalThis.__codearenaDiagExecCheck = true;');
  assert.equal(globalThis.__codearenaDiagExecCheck, false);
  delete globalThis.__codearenaDiagExecCheck;
});

test('SQL (node-sql-parser MySQL): valid queries pass, syntax errors carry exact multi-line offset', async () => {
  const ok = await analyzeCodeSyntax(
    'sql',
    `-- Sample valid query
SELECT id, full_name
FROM students
WHERE branch = 'CSE'
ORDER BY id ASC;`,
  );
  assert.equal(ok.diagnostics.length, 0);

  const bad = await analyzeCodeSyntax(
    'sql',
    `SELECT id, name
FROM students;

SELECT * FORM courses;`,
  );
  assert.equal(bad.diagnostics.length, 1);
  assert.equal(bad.diagnostics[0].line, 4);
  assert.ok(bad.diagnostics[0].column >= 10);

  const unclosedStr = await analyzeCodeSyntax('sql', "SELECT * FROM users WHERE name = 'unclosed");
  assert.ok(unclosedStr.diagnostics.some((d) => d.code === 'sql-unclosed-token'));
});

test('HTML (parse5): valid HTML5 passes, unclosed tags/parse errors detected, warnings separated', async () => {
  const ok = await analyzeCodeSyntax(
    'html',
    `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Demo</title></head>
<body>
  <main>
    <div><p>Paragraph with optional end tag</div>
    <img src="pic.png" alt="Sample picture">
  </main>
</body>
</html>`,
  );
  assert.equal(ok.diagnostics.length, 0);

  const bad = await analyzeCodeSyntax(
    'html',
    `<div>
  <span>missing close
</div>
<img src="logo.png">`,
  );
  const errors = bad.diagnostics.filter((d) => d.severity === 'error');
  const warnings = bad.diagnostics.filter((d) => d.severity === 'warning');
  assert.ok(errors.some((e) => e.code === 'missing-end-tag' && e.line === 2));
  assert.ok(warnings.some((w) => w.code === 'img-missing-alt' && w.line === 4));
});

test('CSS (css-tree): valid CSS3 passes, empty values/malformed syntax/unclosed braces detected', async () => {
  const ok = await analyzeCodeSyntax(
    'css',
    `.nav {
  display: flex;
  gap: 1rem;
  color: #18181B;
}`,
  );
  assert.equal(ok.diagnostics.length, 0);

  const bad = await analyzeCodeSyntax(
    'css',
    `.card {
  color: ;
  : blue;
}
.empty {}
.open {
  width: 100%;`,
  );
  const errors = bad.diagnostics.filter((d) => d.severity === 'error');
  const warnings = bad.diagnostics.filter((d) => d.severity === 'warning');
  assert.ok(errors.some((e) => e.code === 'css-empty-value' && e.line === 2));
  assert.ok(errors.some((e) => e.line === 3));
  assert.ok(errors.some((e) => e.code === 'css-unclosed-brace' && e.line === 6));
  assert.ok(warnings.some((w) => w.code === 'css-empty-rule' && w.line === 5));
});

test('Oversized source files are rejected gracefully without freezing parser', async () => {
  const huge = 'int x = 1;\n'.repeat(Math.ceil(MAX_SOURCE_CHARS / 10) + 50);
  const res = await analyzeCodeSyntax('java', huge);
  assert.equal(res.engine, 'size-guard');
  assert.equal(res.diagnostics[0].code, 'source-too-large');
});

test('Stale diagnostic responses are ignored cleanly', () => {
  assert.equal(shouldApplyDiagnosticResult(5, 5, false), true);
  assert.equal(shouldApplyDiagnosticResult(5, 4, false), false);
  assert.equal(shouldApplyDiagnosticResult(5, 5, true), false);
});

test('Centralized Run/Submit gate enforces errors, pending, unsupported language, warnings, and unavailable execution', () => {
  const enabledCaps = {
    ...DEFAULT_EXECUTION_CAPABILITIES,
    codeExecutionEnabled: true,
    submissionQueueEnabled: true,
    sqlExecutionEnabled: true,
    runSupported: true,
    submitSupported: true,
  };

  // 1. Valid code + enabled caps -> both allowed
  const ok = computeExecutionGateState({
    language: 'java',
    sourceCode: 'public class Main { public static void main(String[] a) {} }',
    diagnostics: [],
    diagnosticsStatus: 'ready',
    capabilities: enabledCaps,
  });
  assert.equal(ok.canRun, true);
  assert.equal(ok.canSubmit, true);

  // 2. Blocking error -> BOTH Run and Submit disabled
  const blocked = computeExecutionGateState({
    language: 'java',
    sourceCode: 'public class Main {',
    diagnostics: [{ severity: 'error', message: 'Unclosed brace' }],
    diagnosticsStatus: 'ready',
    capabilities: enabledCaps,
  });
  assert.equal(blocked.canRun, false);
  assert.equal(blocked.canSubmit, false);
  assert.equal(blocked.validationBlocked, true);
  assert.match(blocked.runBlockReason, /1 blocking error/i);

  // 3. Pending diagnostics -> BOTH Run and Submit disabled
  const pending = computeExecutionGateState({
    language: 'python',
    sourceCode: 'print(1)',
    diagnostics: [],
    diagnosticsStatus: 'pending',
    capabilities: enabledCaps,
  });
  assert.equal(pending.canRun, false);
  assert.equal(pending.canSubmit, false);
  assert.equal(pending.diagnosticsPending, true);

  // 4. Warnings ONLY -> do NOT block execution
  const warnOnly = computeExecutionGateState({
    language: 'java',
    sourceCode: 'public class Main { public static void main(String[] a) {} }',
    diagnostics: [{ severity: 'warning', message: 'Unchecked cast' }],
    diagnosticsStatus: 'ready',
    capabilities: enabledCaps,
  });
  assert.equal(warnOnly.canRun, true);
  assert.equal(warnOnly.canSubmit, true);
  assert.equal(warnOnly.warningCount, 1);

  // 5. Execution disabled (current default flags=false) -> BOTH stay disabled even when syntax is valid!
  const execOff = computeExecutionGateState({
    language: 'java',
    sourceCode: 'public class Main { public static void main(String[] a) {} }',
    diagnostics: [],
    diagnosticsStatus: 'ready',
    capabilities: DEFAULT_EXECUTION_CAPABILITIES,
  });
  assert.equal(execOff.validationBlocked, false);
  assert.equal(execOff.executionUnavailable, true);
  assert.equal(execOff.canRun, false);
  assert.equal(execOff.canSubmit, false);

  // 6. Run enabled, Submit queue paused -> Run allowed, Submit disabled
  const runOnly = computeExecutionGateState({
    language: 'python',
    sourceCode: 'print(1)',
    diagnostics: [],
    diagnosticsStatus: 'ready',
    capabilities: { ...enabledCaps, submitSupported: false },
  });
  assert.equal(runOnly.canRun, true);
  assert.equal(runOnly.canSubmit, false);

  // 7. Unsupported language -> BOTH disabled
  const unsupported = computeExecutionGateState({
    language: 'cobol',
    sourceCode: 'DISPLAY "HI".',
    diagnostics: [],
    diagnosticsStatus: 'ready',
    capabilities: enabledCaps,
  });
  assert.equal(unsupported.canRun, false);
  assert.equal(unsupported.canSubmit, false);

  // 8. SQL disabled execution even with valid query
  const sqlOff = computeExecutionGateState({
    language: 'sql',
    sourceCode: 'SELECT 1;',
    isSql: true,
    diagnostics: [],
    diagnosticsStatus: 'ready',
    capabilities: DEFAULT_EXECUTION_CAPABILITIES,
  });
  assert.equal(sqlOff.canRun, false);
  assert.equal(sqlOff.canSubmit, false);
  assert.equal(sqlOff.executionUnavailable, true);
});

test('Option 1 — Python Ruff WASM detects undefined names, unused vars/imports, and syntax errors', async () => {
  const res = await analyzeCodeSyntax(
    'python',
    `import os
def compute():
    unused_val = 42
    return missing_var
`,
    { ruffWasmBytes: RUFF_WASM_BYTES },
  );
  assert.equal(res.engine, 'ruff-wasm-python');
  assert.equal(res.diagnostics.filter((d) => d.severity === 'error').length, 0);
  assert.ok(res.diagnostics.some((d) => d.code === 'F401' && d.severity === 'warning'));
  assert.ok(res.diagnostics.some((d) => d.code === 'F841' && d.severity === 'warning'));
  assert.ok(res.diagnostics.some((d) => d.code === 'F821' && d.severity === 'warning'));

  const syntaxErr = await analyzeCodeSyntax('python', 'def broken()\n    print(1)\n', {
    ruffWasmBytes: RUFF_WASM_BYTES,
  });
  assert.ok(syntaxErr.diagnostics.some((d) => d.severity === 'error' && d.line === 1));
});

test('Option 1 — JavaScript semantic linter flags unused vars, undefined names, unreachable code, dupe keys, and ==', async () => {
  const res = await analyzeCodeSyntax(
    'javascript',
    `function run(n) {
  const unused = 123;
  const obj = { a: 1, a: 2 };
  if (n == 5) {
    return unknownFn(obj.a);
    console.log('never');
  }
  return n == null ? 0 : n;
}
run(5);
`,
  );
  assert.equal(res.diagnostics.filter((d) => d.severity === 'error').length, 0);
  assert.ok(res.diagnostics.some((d) => d.code === 'no-unused-vars' && d.message.includes('unused')));
  assert.ok(res.diagnostics.some((d) => d.code === 'no-dupe-keys' && d.message.includes('a')));
  assert.ok(res.diagnostics.some((d) => d.code === 'no-undef' && d.message.includes('unknownFn')));
  assert.ok(res.diagnostics.some((d) => d.code === 'no-unreachable'));
  const eqeqItems = res.diagnostics.filter((d) => d.code === 'eqeqeq');
  assert.equal(eqeqItems.length, 1); // n == 5 flagged, n == null ignored!
});

test('Option 1 — SQL schema-aware validator warns on unknown tables/columns without blocking CTEs or aliases', async () => {
  const schemaSummaryJson = JSON.stringify({
    tables: [
      {
        name: 'students',
        columns: [
          { name: 'id', type: 'INT' },
          { name: 'full_name', type: 'VARCHAR(100)' },
          { name: 'branch', type: 'VARCHAR(20)' },
        ],
      },
    ],
  });

  const clean = await analyzeCodeSyntax(
    'sql',
    `WITH cse AS (SELECT id, full_name FROM students WHERE branch = 'CSE')
SELECT id, full_name AS student_name FROM cse ORDER BY student_name;`,
    { schemaSummaryJson },
  );
  assert.equal(clean.diagnostics.length, 0);

  const badTable = await analyzeCodeSyntax('sql', 'SELECT id FROM non_existent_table;', {
    schemaSummaryJson,
  });
  assert.ok(badTable.diagnostics.some((d) => d.code === 'unknown-table' && d.severity === 'warning'));

  const badCol = await analyzeCodeSyntax('sql', 'SELECT s.id, s.missing_col FROM students s;', {
    schemaSummaryJson,
  });
  assert.ok(badCol.diagnostics.some((d) => d.code === 'unknown-column' && d.severity === 'warning' && d.message.includes('missing_col')));
});

test('Java regression — exact screenshot bug (h on line 6 before comment on line 8) and 10 required scenarios', async () => {
  // 1. Exact screenshot bug: `h` inside main() on line 6 before comment on line 8
  const repro = await analyzeCodeSyntax(
    'java',
    `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        h

        // write your Java 21 solution here
    }
}`,
  );
  const reproErrs = repro.diagnostics.filter((d) => d.severity === 'error');
  assert.equal(reproErrs.length, 1);
  assert.equal(reproErrs[0].line, 6, `Expected error on line 6, got ${JSON.stringify(reproErrs)}`);
  assert.equal(reproErrs[0].column, 9);
  assert.doesNotMatch(reproErrs[0].message, /solution here|\/\/|write your/i);
  assert.match(reproErrs[0].message, /Invalid Java statement/i);

  // 2. Incomplete Java statement before comment
  const incomplete = await analyzeCodeSyntax(
    'java',
    `public class Main {
    public static void main(String[] args) {
        int x =
        // comment line
    }
}`,
  );
  const incErrs = incomplete.diagnostics.filter((d) => d.severity === 'error');
  assert.ok(incErrs.length >= 1);
  assert.equal(incErrs[0].line, 3);
  assert.doesNotMatch(incErrs[0].message, /comment line/i);

  // 3. Remove semicolon before comment & block comment & inline comment
  const noSemiComment = await analyzeCodeSyntax(
    'java',
    `public class Main {
    public static void main(String[] args) {
        int x = 5 // inline comment
        /* block
           comment */
    }
}`,
  );
  assert.equal(noSemiComment.diagnostics[0].line, 3);
  assert.equal(noSemiComment.diagnostics[0].column, 18);
  assert.doesNotMatch(noSemiComment.diagnostics[0].message, /inline comment|block|comment/i);

  // 4. Remove opening or closing brace
  const noClose = await analyzeCodeSyntax(
    'java',
    `public class Main {
    public static void main(String[] args) {
        System.out.println("ok");
}`,
  );
  assert.ok(noClose.diagnostics.some((d) => d.code === 'unclosed-delimiter' && d.line === 1));

  // 5. Invalid variable declaration (`int = 5;`) highlights `=` on line 3 col 13
  const badDecl = await analyzeCodeSyntax(
    'java',
    `public class Main {
    public static void main(String[] args) {
        int = 5;
    }
}`,
  );
  assert.ok(badDecl.diagnostics.length >= 1);
  assert.equal(badDecl.diagnostics[0].line, 3);
  assert.equal(badDecl.diagnostics[0].column, 13);

  // 6. Malformed type assignment syntax (`int x = "a" + ;`)
  const badAssign = await analyzeCodeSyntax(
    'java',
    `public class Main {
    public static void main(String[] args) {
        int x = "a" + ;
    }
}`,
  );
  assert.ok(badAssign.diagnostics.some((d) => d.line === 3));

  // 7. Valid Java 21 code (record, var, switch expression)
  const valid21 = await analyzeCodeSyntax(
    'java',
    `public class Main {
    record Point(int x, int y) {}
    public static void main(String[] args) {
        var p = new Point(1, 2);
        String out = switch (p.x()) {
            case 1 -> "one";
            default -> "other";
        };
        System.out.println(out);
    }
}`,
  );
  assert.equal(valid21.diagnostics.length, 0);

  // 8. Error then corrected
  const corrected = await analyzeCodeSyntax(
    'java',
    `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int h = sc.hasNextInt() ? sc.nextInt() : 0;
        System.out.println(h);
        // write your Java 21 solution here
    }
}`,
  );
  assert.equal(corrected.diagnostics.length, 0);

  // 9 & 10. Multiple errors at different lines separated by comments
  const multi = await analyzeCodeSyntax(
    'java',
    `public class Main {
    public static void main(String[] args) {
        int a = 1
        // comment A
        int b = 2
        // comment B
    }
}`,
  );
  const multiErrs = multi.diagnostics.filter((d) => d.severity === 'error');
  assert.equal(multiErrs.length, 2);
  assert.equal(multiErrs[0].line, 3);
  assert.equal(multiErrs[1].line, 5);
  assert.doesNotMatch(multiErrs[0].message, /comment A/i);
  assert.doesNotMatch(multiErrs[1].message, /comment B/i);
});

test('All languages comment-anchoring regression — C, C++, SQL, CSS never blame comments', async () => {
  // C: bare identifier before comment & return 0
  const cIdent = await analyzeCodeSyntax(
    'c',
    `#include <stdio.h>
int main(void) {
    h
    // write your C solution here
    return 0;
}`,
  );
  assert.equal(cIdent.diagnostics[0].line, 3);
  assert.equal(cIdent.diagnostics[0].column, 5);
  assert.doesNotMatch(cIdent.diagnostics[0].message, /solution here|return/i);

  // C: missing semicolon before printf (UserDefinedLiteral false-negative fix)
  const cNoSemiPrintf = await analyzeCodeSyntax(
    'c',
    `#include <stdio.h>
int main(void) {
    int x = 5
    printf("%d\\n", x);
    return 0;
}`,
  );
  assert.ok(cNoSemiPrintf.diagnostics.some((d) => d.line === 3 && /;/.test(d.message)), JSON.stringify(cNoSemiPrintf.diagnostics));

  // C: missing semicolon before closing brace with trailing comment
  const cNoSemiBrace = await analyzeCodeSyntax(
    'c',
    `#include <stdio.h>
int main(void) {
    printf("hi")
    // trailing comment
}`,
  );
  assert.equal(cNoSemiBrace.diagnostics[0].line, 3);
  assert.doesNotMatch(cNoSemiBrace.diagnostics[0].message, /trailing comment/i);

  // C++: bare identifier before comment & return 0
  const cppIdent = await analyzeCodeSyntax(
    'cpp',
    `#include <iostream>
using namespace std;
int main() {
    h
    // write your C++ solution here
    return 0;
}`,
  );
  assert.equal(cppIdent.diagnostics[0].line, 4);
  assert.equal(cppIdent.diagnostics[0].column, 5);
  assert.doesNotMatch(cppIdent.diagnostics[0].message, /solution here|return/i);

  // SQL: incomplete WHERE before trailing comment
  const sqlWhere = await analyzeCodeSyntax(
    'sql',
    `SELECT id
FROM users
WHERE
-- trailing comment`,
  );
  assert.equal(sqlWhere.diagnostics[0].line, 3);
  assert.doesNotMatch(sqlWhere.diagnostics[0].message, /Expected "|"trailing comment/i);

  // CSS: missing semicolon before comment highlights only first line
  const cssSemi = await analyzeCodeSyntax(
    'css',
    `.box {
  color: red
  /* comment here */
  background: blue;
}`,
  );
  assert.equal(cssSemi.diagnostics[0].line, 2);
  assert.equal(cssSemi.diagnostics[0].endLine, 2);
  assert.match(cssSemi.diagnostics[0].message, /Missing ";"/i);
});
