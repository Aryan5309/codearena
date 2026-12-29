/**
 * Browser-side Python linting via Ruff WebAssembly (`@astral-sh/ruff-wasm-web`).
 * Zero server load, zero Python execution — falls back gracefully to `@lezer/python`
 * if WebAssembly is unavailable or fails to initialize.
 */

import { ENGINE_METADATA, makeDiagnostic } from './diagnosticTypes.js';

let ruffInitPromise = null;
let ruffWorkspace = null;

async function ensureRuffWorkspace(wasmSource = null) {
  if (ruffWorkspace) return ruffWorkspace;
  if (!ruffInitPromise) {
    ruffInitPromise = (async () => {
      const ruffMod = await import('@astral-sh/ruff-wasm-web');
      const init = ruffMod.default;
      const { Workspace, PositionEncoding } = ruffMod;
      if (wasmSource) {
        await init({ module_or_path: wasmSource });
      } else {
        await init();
      }
      // Focus on real correctness/beginner-helpful rules (syntax + pyflakes + key pycodestyle)
      // without noisy line-length / formatting nitpicks on starter templates.
      ruffWorkspace = new Workspace(
        {
          lint: {
            select: ['E', 'F', 'W'],
            ignore: ['E501', 'W291', 'W292', 'W293', 'E302', 'E303', 'E305', 'E402'],
          },
        },
        PositionEncoding.Utf16,
      );
      return ruffWorkspace;
    })().catch((err) => {
      ruffInitPromise = null;
      throw err;
    });
  }
  return ruffInitPromise;
}

/**
 * Checks Python source with Ruff WASM. Returns `null` when Ruff WASM cannot run in the
 * current environment (caller falls back seamlessly to `@lezer/python`).
 */
export async function checkPythonWithRuff(code, lineStarts, { wasmSource = null } = {}) {
  // Inside plain Node without explicit wasmSource, skip fetch-based WASM init cleanly.
  const hasExplicitWasm = wasmSource != null;
  const isBrowserLike = typeof window !== 'undefined' && typeof WebAssembly !== 'undefined';
  if (!hasExplicitWasm && !isBrowserLike) {
    return null;
  }

  let ws;
  try {
    ws = await ensureRuffWorkspace(wasmSource);
  } catch {
    return null;
  }

  let rawDiags;
  try {
    rawDiags = ws.check(code);
  } catch {
    return null;
  }

  if (!Array.isArray(rawDiags)) {
    return null;
  }

  const engineMeta = ENGINE_METADATA.pythonRuff || {
    id: 'ruff-wasm-python',
    label: 'Python 3 (Ruff WASM)',
    scopeNote: 'Real Ruff WASM syntax, undefined-name, unused-variable/import checks in browser (zero execution).',
    semantic: true,
  };

  const diagnostics = rawDiags.map((d) => {
    const codeStr = typeof d.code === 'string' ? d.code : 'invalid-syntax';
    const isSyntaxError =
      codeStr === 'invalid-syntax'
      || d.code == null
      || /syntax|indentation|unexpected eof|unterminated/i.test(String(d.message || ''));
    const startLine = Math.max(1, Number(d.start_location?.row) || 1);
    const startCol = Math.max(1, Number(d.start_location?.column) || 1);
    const endLine = Math.max(startLine, Number(d.end_location?.row) || startLine);
    const endCol = Math.max(
      endLine === startLine ? startCol + 1 : 1,
      Number(d.end_location?.column) || startCol + 1,
    );

    const msg = codeStr && codeStr !== 'invalid-syntax'
      ? `${d.message} (${codeStr})`
      : String(d.message || 'Python syntax error.');

    return makeDiagnostic(code, lineStarts, {
      source: 'ruff-wasm',
      language: 'python',
      engine: engineMeta.id,
      severity: isSyntaxError ? 'error' : 'warning',
      errorType: isSyntaxError ? 'syntax' : 'warning',
      line: startLine,
      column: startCol,
      endLine,
      endColumn: endCol,
      code: codeStr,
      message: msg,
    });
  });

  return {
    engineMeta,
    diagnostics,
  };
}
