/**
 * Pure static JavaScript semantic linter powered by `eslint-scope` + `acorn-walk`
 * over a parsed `acorn` AST. Zero `eval`, zero execution, zero server load.
 *
 * Emits non-blocking warnings/style hints ONLY:
 * - Unused variables (skips names prefixed with `_` and top-level function exports)
 * - Undefined identifiers (checked against standard ES + Node.js + Web globals)
 * - Unreachable statements after return/throw/break/continue
 * - Duplicate object literal keys
 * - Loose equality (`==` / `!=`, ignoring `null`) as style info
 */

import * as eslintScope from 'eslint-scope';
import * as walk from 'acorn-walk';
import { makeDiagnostic } from './diagnosticTypes.js';

const KNOWN_JS_GLOBALS = new Set([
  // ECMAScript built-ins
  'Array', 'ArrayBuffer', 'Atomics', 'BigInt', 'BigInt64Array', 'BigUint64Array',
  'Boolean', 'DataView', 'Date', 'Error', 'EvalError', 'Float32Array', 'Float64Array',
  'Function', 'Infinity', 'Int8Array', 'Int16Array', 'Int32Array', 'Intl', 'JSON',
  'Map', 'Math', 'NaN', 'Number', 'Object', 'Promise', 'Proxy', 'RangeError',
  'ReferenceError', 'Reflect', 'RegExp', 'Set', 'SharedArrayBuffer', 'String',
  'Symbol', 'SyntaxError', 'TypeError', 'URIError', 'Uint8Array', 'Uint8ClampedArray',
  'Uint16Array', 'Uint32Array', 'WeakMap', 'WeakRef', 'WeakSet', 'decodeURI',
  'decodeURIComponent', 'encodeURI', 'encodeURIComponent', 'escape', 'eval',
  'globalThis', 'isFinite', 'isNaN', 'parseFloat', 'parseInt', 'undefined', 'unescape',
  'structuredClone', 'queueMicrotask', 'FinalizationRegistry', 'AggregateError',
  // Node.js runtime globals (CodeArena JS starter uses CommonJS + stdin)
  'require', 'module', 'exports', 'process', 'Buffer', 'console', '__dirname', '__filename',
  'global', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate',
  'clearImmediate', 'URL', 'URLSearchParams', 'TextEncoder', 'TextDecoder', 'crypto',
  'performance', 'fetch', 'AbortController', 'AbortSignal', 'Event', 'EventTarget',
  // Common browser globals (safe allowlist)
  'window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'alert',
  'confirm', 'prompt', 'atob', 'btoa', 'requestAnimationFrame', 'cancelAnimationFrame',
  'arguments',
]);

export function analyzeJsSemantics(ast, code, lineStarts, engineId) {
  const diagnostics = [];
  if (!ast) return diagnostics;

  // 1. Scope analysis: unused variables + undefined identifier references
  const exportedNames = new Set();
  if (Array.isArray(ast.body)) {
    for (const stmt of ast.body) {
      if (stmt.type === 'ExportNamedDeclaration') {
        if (stmt.declaration?.id?.name) exportedNames.add(stmt.declaration.id.name);
        if (Array.isArray(stmt.declaration?.declarations)) {
          for (const d of stmt.declaration.declarations) {
            if (d.id?.name) exportedNames.add(d.id.name);
          }
        }
        if (Array.isArray(stmt.specifiers)) {
          for (const s of stmt.specifiers) {
            if (s.local?.name) exportedNames.add(s.local.name);
          }
        }
      } else if (stmt.type === 'ExportDefaultDeclaration' && stmt.declaration?.id?.name) {
        exportedNames.add(stmt.declaration.id.name);
      }
    }
  }

  try {
    const scopeManager = eslintScope.analyze(ast, {
      ecmaVersion: 2022,
      sourceType: ast.sourceType || 'script',
      ignoreEval: true,
    });

    const seenThrough = new Set();
    for (const scope of scopeManager.scopes) {
      // Undefined references appear in global scope's `through` list
      if (scope.type === 'global' || scope.type === 'module') {
        for (const ref of scope.through) {
          const name = ref.identifier?.name;
          if (!name || KNOWN_JS_GLOBALS.has(name) || ref.resolved) continue;
          const key = `${name}:${ref.identifier.start}`;
          if (seenThrough.has(key)) continue;
          seenThrough.add(key);
          diagnostics.push(
            makeDiagnostic(code, lineStarts, {
              source: 'js-scope',
              language: 'javascript',
              engine: engineId,
              severity: 'warning',
              errorType: 'warning',
              from: ref.identifier.start,
              to: ref.identifier.end,
              line: ref.identifier.loc?.start?.line,
              column: (ref.identifier.loc?.start?.column ?? 0) + 1,
              code: 'no-undef',
              message: `'${name}' is not defined.`,
            }),
          );
        }
      }

      // Unused declared variables (skip parameters, underscore-prefixed, and module-level exported funcs)
      for (const variable of scope.variables) {
        if (!variable.defs || variable.defs.length === 0) continue;
        const name = variable.name;
        if (name.startsWith('_')) continue;
        const isParam = variable.defs.some((def) => def.type === 'Parameter');
        if (isParam) continue;
        const isFunctionDecl = variable.defs.some((def) => def.type === 'FunctionName');
        const isCatch = variable.defs.some((def) => def.type === 'CatchClause');
        if (isCatch) continue;

        const hasRead = variable.references.some((ref) => ref.isRead());
        if (!hasRead && !(isFunctionDecl && scope.type === 'global')) {
          const idNode = variable.identifiers?.[0];
          if (!idNode) continue;
          // Ignore exported bindings
          if (exportedNames.has(name)) {
            continue;
          }
          diagnostics.push(
            makeDiagnostic(code, lineStarts, {
              source: 'js-scope',
              language: 'javascript',
              engine: engineId,
              severity: 'warning',
              errorType: 'warning',
              from: idNode.start,
              to: idNode.end,
              line: idNode.loc?.start?.line,
              column: (idNode.loc?.start?.column ?? 0) + 1,
              code: 'no-unused-vars',
              message: `'${name}' is declared but never used.`,
            }),
          );
        }
      }
    }
  } catch {
    // Keep syntax result intact if scope analyzer encounters bleeding-edge syntax
  }

  // 2. AST structural hints: unreachable code, duplicate object keys, loose equality
  try {
    const checkStatements = (stmts) => {
      if (!Array.isArray(stmts)) return;
      let terminated = false;
      for (const stmt of stmts) {
        if (terminated) {
          // Hoisted function declarations remain reachable in JS
          if (stmt.type !== 'FunctionDeclaration' && stmt.type !== 'EmptyStatement') {
            diagnostics.push(
              makeDiagnostic(code, lineStarts, {
                source: 'js-ast',
                language: 'javascript',
                engine: engineId,
                severity: 'warning',
                errorType: 'warning',
                from: stmt.start,
                to: stmt.end,
                line: stmt.loc?.start?.line,
                column: (stmt.loc?.start?.column ?? 0) + 1,
                code: 'no-unreachable',
                message: 'Unreachable code detected after control transfer statement.',
              }),
            );
            break;
          }
        }
        if (
          stmt.type === 'ReturnStatement'
          || stmt.type === 'ThrowStatement'
          || stmt.type === 'BreakStatement'
          || stmt.type === 'ContinueStatement'
        ) {
          terminated = true;
        }
      }
    };

    walk.simple(ast, {
      BlockStatement(node) {
        checkStatements(node.body);
      },
      Program(node) {
        checkStatements(node.body);
      },
      ObjectExpression(node) {
        const seen = new Map();
        for (const prop of node.properties || []) {
          if (prop.type !== 'Property' || prop.computed) continue;
          const keyName =
            prop.key.type === 'Identifier'
              ? prop.key.name
              : prop.key.type === 'Literal'
                ? String(prop.key.value)
                : null;
          if (!keyName) continue;
          if (seen.has(keyName)) {
            diagnostics.push(
              makeDiagnostic(code, lineStarts, {
                source: 'js-ast',
                language: 'javascript',
                engine: engineId,
                severity: 'warning',
                errorType: 'warning',
                from: prop.key.start,
                to: prop.key.end,
                line: prop.key.loc?.start?.line,
                column: (prop.key.loc?.start?.column ?? 0) + 1,
                code: 'no-dupe-keys',
                message: `Duplicate key '${keyName}' in object literal.`,
              }),
            );
          } else {
            seen.set(keyName, prop.key.loc?.start?.line || 1);
          }
        }
      },
      BinaryExpression(node) {
        if (node.operator !== '==' && node.operator !== '!=') return;
        // Skip idiomatic `x == null` / `x != null` checks
        const isNullCheck =
          (node.left.type === 'Literal' && node.left.value === null)
          || (node.right.type === 'Literal' && node.right.value === null);
        if (isNullCheck) return;
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'js-ast',
            language: 'javascript',
            engine: engineId,
            severity: 'info',
            errorType: 'style',
            from: node.start,
            to: node.end,
            line: node.loc?.start?.line,
            column: (node.loc?.start?.column ?? 0) + 1,
            code: 'eqeqeq',
            message: `Prefer strict '${node.operator}=' over '${node.operator}'.`,
          }),
        );
      },
    });
  } catch {
    // Ignore walk errors on exotic syntax nodes
  }

  return diagnostics;
}
