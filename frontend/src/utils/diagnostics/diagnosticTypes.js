/**
 * Shared diagnostic types, limits, and line/column/offset mapping helpers.
 * Pure JS (zero React/DOM/CodeMirror dependency) so diagnostics remain unit-testable in Node.
 */

export const MAX_SOURCE_CHARS = 65_536;
export const DIAGNOSTICS_DEBOUNCE_MS = 350;
export const MAX_DIAGNOSTICS_PER_FILE = 50;

export const ENGINE_METADATA = {
  java: {
    id: 'lezer-java',
    label: 'Java Syntax Parser (@lezer/java)',
    scopeNote: 'Syntax-only fallback. When the JDK compiler service is available, full Java 21 compilation & type checks run automatically.',
    semantic: false,
  },
  javaJavac: {
    id: 'javac-in-process',
    label: 'Java 21 Compiler (javac)',
    scopeNote: 'In-process JDK parse + type analysis (-proc:none, zero execution). Checks syntax, types, symbols, and compiler warnings.',
    semantic: true,
  },
  c: {
    id: 'lezer-cpp-c',
    label: 'C Syntax Parser (@lezer/cpp)',
    scopeNote: 'Syntax-only validation (no C compiler/preprocessor execution). Does not resolve #include headers or C type checking.',
    semantic: false,
  },
  cpp: {
    id: 'lezer-cpp',
    label: 'C++ Syntax Parser (@lezer/cpp)',
    scopeNote: 'Syntax-only validation (no G++/Clang execution). Does not instantiate templates or check STL types.',
    semantic: false,
  },
  python: {
    id: 'lezer-python',
    label: 'Python 3 Parser (@lezer/python)',
    scopeNote: 'Syntax and indentation validation (no Python execution). Does not detect runtime NameError/TypeError.',
    semantic: false,
  },
  pythonRuff: {
    id: 'ruff-wasm-python',
    label: 'Python 3 (Ruff WASM)',
    scopeNote: 'Browser WebAssembly Ruff linter: syntax, undefined names, unused vars/imports (zero execution).',
    semantic: true,
  },
  javascript: {
    id: 'acorn-lezer-js',
    label: 'JavaScript (Acorn + Scope Lint)',
    scopeNote: 'Syntax, unused-variable, undefined-identifier, unreachable-code, and duplicate-key analysis (zero execution).',
    semantic: true,
  },
  sql: {
    id: 'node-sql-parser-mysql',
    label: 'MySQL 8.0 Parser + Schema Lint',
    scopeNote: 'Static MySQL syntax & challenge schema table/column warnings (zero DB connection or execution).',
    semantic: false,
  },
  html: {
    id: 'parse5-html5',
    label: 'HTML5 Parser (parse5)',
    scopeNote: 'WHATWG HTML5 syntax, structural tag balance, and accessibility warning checks (zero script execution).',
    semantic: false,
  },
  css: {
    id: 'css-tree-css3',
    label: 'CSS3 Parser (css-tree)',
    scopeNote: 'W3C CSS Syntax Level 3 parsing for malformed rules, declarations, and unmatched braces (zero execution).',
    semantic: false,
  },
};

export function normalizeLanguageId(language) {
  const key = String(language || '').trim().toLowerCase();
  if (key === 'js') return 'javascript';
  if (key === 'py') return 'python';
  if (key === 'c++') return 'cpp';
  return key;
}

export function isSupportedDiagnosticLanguage(language) {
  const key = normalizeLanguageId(language);
  return key === 'c'
    || key === 'cpp'
    || key === 'java'
    || key === 'python'
    || key === 'javascript'
    || key === 'sql'
    || key === 'html'
    || key === 'css';
}

export function computeLineStarts(text) {
  const src = String(text ?? '');
  const starts = [0];
  for (let i = 0; i < src.length; i += 1) {
    if (src.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

export function offsetToLineCol(lineStarts, rawOffset, maxLength) {
  const offset = Math.max(0, Math.min(rawOffset ?? 0, maxLength ?? 0));
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (lineStarts[mid] <= offset) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  const lineIdx = Math.max(0, hi);
  return {
    line: lineIdx + 1,
    column: offset - lineStarts[lineIdx] + 1,
  };
}

export function lineColToOffset(lineStarts, line, column, maxLength) {
  const safeLineIdx = Math.max(0, Math.min((Number(line) || 1) - 1, lineStarts.length - 1));
  const colOffset = Math.max(0, (Number(column) || 1) - 1);
  return Math.max(0, Math.min(lineStarts[safeLineIdx] + colOffset, maxLength ?? 0));
}

export function makeDiagnostic(sourceText, lineStarts, raw) {
  const len = sourceText.length;
  const fromOffset =
    typeof raw.from === 'number'
      ? Math.max(0, Math.min(raw.from, len))
      : lineColToOffset(lineStarts, raw.line ?? 1, raw.column ?? 1, len);
  const startPos =
    typeof raw.line === 'number' && typeof raw.column === 'number'
      ? { line: Math.max(1, raw.line), column: Math.max(1, raw.column) }
      : offsetToLineCol(lineStarts, fromOffset, len);

  let toOffset =
    typeof raw.to === 'number'
      ? Math.max(fromOffset, Math.min(raw.to, len))
      : typeof raw.endLine === 'number' && typeof raw.endColumn === 'number'
        ? Math.max(fromOffset, lineColToOffset(lineStarts, raw.endLine, raw.endColumn, len))
        : fromOffset;

  // Ensure a visible underline span in CodeMirror when an error sits on an empty/EOF point.
  if (toOffset === fromOffset && len > 0) {
    if (fromOffset < len && sourceText[fromOffset] !== '\n') {
      toOffset = Math.min(len, fromOffset + 1);
    } else if (fromOffset > 0 && sourceText[fromOffset - 1] !== '\n') {
      // keep fromOffset anchored slightly left for EOL missing-semicolon underlines
      return {
        id: raw.id || `${raw.source || 'diag'}:${raw.severity || 'error'}:${startPos.line}:${startPos.column}:${raw.code || ''}:${raw.message}`,
        source: raw.source || 'parser',
        language: raw.language || '',
        engine: raw.engine || '',
        severity: raw.severity === 'warning' || raw.severity === 'info' ? raw.severity : 'error',
        errorType: raw.errorType || (raw.severity === 'warning' ? 'warning' : 'syntax'),
        line: startPos.line,
        column: startPos.column,
        endLine: startPos.line,
        endColumn: startPos.column + 1,
        from: fromOffset - 1,
        to: fromOffset,
        code: raw.code || null,
        message: String(raw.message || 'Syntax error').trim(),
      };
    }
  }

  const endPos =
    typeof raw.endLine === 'number' && typeof raw.endColumn === 'number'
      ? { line: Math.max(startPos.line, raw.endLine), column: Math.max(1, raw.endColumn) }
      : offsetToLineCol(lineStarts, toOffset, len);

  return {
    id: raw.id || `${raw.source || 'diag'}:${raw.severity || 'error'}:${startPos.line}:${startPos.column}:${raw.code || ''}:${raw.message}`,
    source: raw.source || 'parser',
    language: raw.language || '',
    engine: raw.engine || '',
    severity: raw.severity === 'warning' || raw.severity === 'info' ? raw.severity : 'error',
    errorType: raw.errorType || (raw.severity === 'warning' ? 'warning' : 'syntax'),
    line: startPos.line,
    column: startPos.column,
    endLine: endPos.line,
    endColumn: Math.max(endPos.line === startPos.line ? startPos.column : 1, endPos.column),
    from: fromOffset,
    to: toOffset,
    code: raw.code || null,
    message: String(raw.message || 'Syntax error').trim(),
  };
}

export function sortAndCapDiagnostics(items, maxCount = MAX_DIAGNOSTICS_PER_FILE) {
  const rank = { error: 0, warning: 1, info: 2 };
  const sorted = [...items].sort((a, b) => {
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    const ra = rank[a.severity] ?? 9;
    const rb = rank[b.severity] ?? 9;
    if (ra !== rb) return ra - rb;
    return String(a.message).localeCompare(String(b.message));
  });

  // Deduplicate identical line/column/message pairs
  const seen = new Set();
  const deduped = [];
  for (const item of sorted) {
    const key = `${item.severity}:${item.line}:${item.column}:${item.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= maxCount) {
      return { items: deduped, truncated: sorted.length > deduped.length };
    }
  }
  return { items: deduped, truncated: false };
}

export function summarizeDiagnostics(diagnostics = []) {
  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;
  for (const d of diagnostics) {
    if (d.severity === 'error') errorCount += 1;
    else if (d.severity === 'warning') warningCount += 1;
    else infoCount += 1;
  }
  return { errorCount, warningCount, infoCount };
}
