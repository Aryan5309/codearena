/**
 * Real parser-based static diagnostics for all 8 CodeArena editor languages:
 * Java, C, C++, Python, JavaScript, SQL (MySQL), HTML5, and CSS3.
 *
 * Security guarantee:
 * - Zero `eval`, `new Function`, `ProcessBuilder`, execution, or network calls.
 * - Uses genuine lazy-loaded AST / LR / spec parsers (never regex-only validation).
 * - Small character-state scanners are used ONLY alongside real parsers to improve
 *   human-readable diagnostics for unclosed quotes/comments/braces or statement splitting.
 */

import {
  ENGINE_METADATA,
  MAX_SOURCE_CHARS,
  computeLineStarts,
  makeDiagnostic,
  normalizeLanguageId,
  offsetToLineCol,
  sortAndCapDiagnostics,
} from './diagnosticTypes.js';
import { analyzeJsSemantics } from './jsSemanticLinter.js';
import { checkPythonWithRuff } from './pythonRuffEngine.js';
import { parseSchemaTablesMap, validateSqlAstAgainstSchema } from './sqlSchemaChecker.js';

const loaderCache = new Map();

function loadModule(key, importer) {
  if (!loaderCache.has(key)) {
    loaderCache.set(
      key,
      importer().catch((err) => {
        loaderCache.delete(key);
        throw err;
      }),
    );
  }
  return loaderCache.get(key);
}

const getLezerJava = () => loadModule('lezer-java', () => import('@lezer/java').then((m) => m.parser));
const getLezerCpp = () => loadModule('lezer-cpp', () => import('@lezer/cpp').then((m) => m.parser));
const getLezerPython = () => loadModule('lezer-python', () => import('@lezer/python').then((m) => m.parser));
const getLezerJs = () => loadModule('lezer-js', () => import('@lezer/javascript').then((m) => m.parser));
const getAcorn = () => loadModule('acorn', () => import('acorn'));
const getParse5 = () => loadModule('parse5', () => import('parse5'));
const getCssTree = () => loadModule('css-tree', () => import('css-tree'));
const getMysqlParser = () =>
  loadModule('node-sql-mysql', () =>
    import('node-sql-parser/build/mysql.js').then((m) => {
      const mod = m?.default ?? m;
      return new mod.Parser();
    }),
  );

// Standard HTML5 void elements (never require end tag)
const HTML_VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

// HTML5 elements whose closing tags are optional per WHATWG spec
const HTML_OPTIONAL_END_ELEMENTS = new Set([
  'html', 'head', 'body', 'p', 'dt', 'dd', 'li', 'option', 'optgroup',
  'colgroup', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'rt', 'rp', 'rb', 'rtc',
]);

const HTML_PARSE_ERROR_MESSAGES = {
  'eof-in-tag': 'Unexpected end of input inside an HTML tag (missing ">").',
  'eof-in-comment': 'Unclosed HTML comment (missing "-->").',
  'abrupt-closing-of-empty-comment': 'Malformed empty HTML comment.',
  'duplicate-attribute': 'Duplicate attribute on the same HTML element.',
  'unexpected-character-in-attribute-name': 'Invalid character in HTML attribute name.',
  'unexpected-character-in-unquoted-attribute-value': 'Invalid character in unquoted HTML attribute value (wrap value in quotes).',
  'missing-attribute-value': 'Attribute is missing a value after "=".',
  'missing-end-tag-name': 'Closing tag "</>" is missing an element name.',
  'end-tag-with-attributes': 'Closing HTML tag must not contain attributes.',
  'end-tag-with-trailing-solidus': 'Closing HTML tag must not end with "/>".',
  'non-void-html-element-start-tag-with-trailing-solidus': 'Non-void HTML element should use an explicit closing tag instead of "/>".',
  'unexpected-question-mark-instead-of-tag-name': 'Unexpected "<?" sequence in HTML markup.',
  'invalid-first-character-of-tag-name': 'Invalid character at start of HTML tag name.',
  'missing-whitespace-between-attributes': 'Missing space between HTML attributes.',
  'missing-whitespace-before-doctype-name': 'Missing space before DOCTYPE name.',
  'unknown-named-character-reference': 'Unknown HTML character entity reference.',
  'unexpected-null-character': 'Unexpected null character in HTML markup.',
  'eof-in-script-html-comment-like-text': 'Unclosed comment inside <script> tag.',
  'missing-whitespace-between-doctype-public-and-system-identifiers': 'Malformed DOCTYPE declaration.',
  'abrupt-doctype-public-identifier': 'Malformed DOCTYPE declaration.',
  'abrupt-doctype-system-identifier': 'Malformed DOCTYPE declaration.',
  'eof-in-doctype': 'Unclosed DOCTYPE declaration (missing ">").',
  'unexpected-solidus-in-tag': 'Unexpected "/" inside HTML opening tag.',
  'nested-comment': 'Nested "<!--" inside HTML comment is invalid.',
  'incorrectly-closed-comment': 'HTML comment closed incorrectly (use "-->").',
};

/**
 * Character-state delimiter & literal scanner (NOT a regex parser!) used solely to produce
 * clearer messages for unclosed braces/parens/strings/comments alongside real LR parsers.
 */
function scanCFamilyDelimiters(code, lineStarts, language, engineId) {
  const diagnostics = [];
  const stack = [];
  const pairs = { '{': '}', '(': ')', '[': ']' };
  const closing = { '}': '{', ')': '(', ']': '[' };
  const len = code.length;
  let i = 0;

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    // Single-line comment
    if (ch === '/' && next === '/') {
      while (i < len && code[i] !== '\n') i += 1;
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      const start = i;
      i += 2;
      let closed = false;
      while (i < len) {
        if (code[i] === '*' && code[i + 1] === '/') {
          i += 2;
          closed = true;
          break;
        }
        i += 1;
      }
      if (!closed) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'lexical',
            language,
            engine: engineId,
            severity: 'error',
            errorType: 'syntax',
            from: start,
            to: Math.min(len, start + 2),
            code: 'unclosed-comment',
            message: 'Unclosed block comment (missing "*/").',
          }),
        );
      }
      continue;
    }

    // Preprocessor lines in C / C++ may contain quotes/angles in #include <...>; skip line bodies safely
    if ((language === 'c' || language === 'cpp') && ch === '#') {
      let colCheck = i - 1;
      let atLineStart = true;
      while (colCheck >= 0 && code[colCheck] !== '\n') {
        if (code[colCheck] !== ' ' && code[colCheck] !== '\t') {
          atLineStart = false;
          break;
        }
        colCheck -= 1;
      }
      if (atLineStart) {
        while (i < len) {
          if (code[i] === '\\' && code[i + 1] === '\n') {
            i += 2;
            continue;
          }
          if (code[i] === '\n') break;
          i += 1;
        }
        continue;
      }
    }

    // Java text block """..."""
    if (language === 'java' && ch === '"' && next === '"' && code[i + 2] === '"') {
      const start = i;
      i += 3;
      let closed = false;
      while (i < len) {
        if (code[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (code[i] === '"' && code[i + 1] === '"' && code[i + 2] === '"') {
          i += 3;
          closed = true;
          break;
        }
        i += 1;
      }
      if (!closed) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'lexical',
            language,
            engine: engineId,
            severity: 'error',
            errorType: 'syntax',
            from: start,
            to: Math.min(len, start + 3),
            code: 'unclosed-text-block',
            message: 'Unclosed Java text block (missing closing """).',
          }),
        );
      }
      continue;
    }

    // Double- or single-quoted string / char literal
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i += 1;
      let closed = false;
      while (i < len) {
        if (code[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          i += 1;
          closed = true;
          break;
        }
        if (code[i] === '\n') {
          break;
        }
        i += 1;
      }
      if (!closed) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'lexical',
            language,
            engine: engineId,
            severity: 'error',
            errorType: 'syntax',
            from: start,
            to: i,
            code: 'unclosed-string',
            message: quote === '"' ? 'Unclosed string literal (missing closing ").' : "Unclosed character literal (missing closing ').",
          }),
        );
      }
      continue;
    }

    if (pairs[ch]) {
      stack.push({ ch, offset: i });
    } else if (closing[ch]) {
      const expectedOpen = closing[ch];
      const top = stack[stack.length - 1];
      if (!top) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'lexical',
            language,
            engine: engineId,
            severity: 'error',
            errorType: 'syntax',
            from: i,
            to: i + 1,
            code: 'unmatched-closing',
            message: `Unmatched closing "${ch}" with no matching "${expectedOpen}".`,
          }),
        );
      } else if (top.ch === expectedOpen) {
        stack.pop();
      } else {
        // Check if an outer matching opener exists
        const idx = stack.map((s) => s.ch).lastIndexOf(expectedOpen);
        if (idx >= 0) {
          while (stack.length - 1 > idx) {
            const unclosed = stack.pop();
            diagnostics.push(
              makeDiagnostic(code, lineStarts, {
                source: 'lexical',
                language,
                engine: engineId,
                severity: 'error',
                errorType: 'syntax',
                from: unclosed.offset,
                to: unclosed.offset + 1,
                code: 'unclosed-delimiter',
                message: `Unclosed "${unclosed.ch}" before "${ch}" (expected "${pairs[unclosed.ch]}").`,
              }),
            );
          }
          stack.pop();
        } else {
          diagnostics.push(
            makeDiagnostic(code, lineStarts, {
              source: 'lexical',
              language,
              engine: engineId,
              severity: 'error',
              errorType: 'syntax',
              from: i,
              to: i + 1,
              code: 'unmatched-closing',
              message: `Unexpected "${ch}" (expected "${pairs[top.ch]}" to close "${top.ch}").`,
            }),
          );
        }
      }
    }
    i += 1;
  }

  for (const unclosed of stack) {
    diagnostics.push(
      makeDiagnostic(code, lineStarts, {
        source: 'lexical',
        language,
        engine: engineId,
        severity: 'error',
        errorType: 'syntax',
        from: unclosed.offset,
        to: unclosed.offset + 1,
        code: 'unclosed-delimiter',
        message: `Unclosed "${unclosed.ch}" (missing closing "${pairs[unclosed.ch]}").`,
      }),
    );
  }

  return diagnostics;
}

/**
 * Character-state helper for C-family code (Java, C, C++):
 * Walks `[from, to]` respecting strings, char literals, Java text blocks, `//` line comments,
 * and `/* ... *\/` block comments. Returns the last non-comment/non-whitespace offset (`codeEnd`),
 * the stripped code text (no comments leaking into messages), and whether the range contains
 * ONLY whitespace and comments.
 */
function inspectCFamilyCodeSpan(code, from, to, language) {
  const start = Math.max(0, from);
  const end = Math.min(code.length, to);
  let i = start;
  let lastCodeEnd = start;
  let firstCodeStart = -1;
  let hasCode = false;
  const codeParts = [];

  const markCode = (segStart, segEnd) => {
    if (segEnd <= segStart) return;
    if (!hasCode) {
      firstCodeStart = segStart;
      hasCode = true;
    }
    lastCodeEnd = segEnd;
    codeParts.push(code.slice(segStart, segEnd));
  };

  while (i < end) {
    const ch = code[i];
    const next = code[i + 1];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      i += 1;
      continue;
    }

    // Single-line comment
    if (ch === '/' && next === '/') {
      while (i < end && code[i] !== '\n') i += 1;
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < end) {
        if (code[i] === '*' && code[i + 1] === '/') {
          i += 2;
          break;
        }
        i += 1;
      }
      continue;
    }

    // Java text block """..."""
    if (language === 'java' && ch === '"' && next === '"' && code[i + 2] === '"') {
      const segStart = i;
      i += 3;
      while (i < end) {
        if (code[i] === '\\' && i + 1 < end) {
          i += 2;
          continue;
        }
        if (code[i] === '"' && code[i + 1] === '"' && code[i + 2] === '"') {
          i += 3;
          break;
        }
        i += 1;
      }
      markCode(segStart, i);
      continue;
    }

    // String or char literal
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const segStart = i;
      i += 1;
      while (i < end) {
        if (code[i] === '\\' && i + 1 < end) {
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          i += 1;
          break;
        }
        if (code[i] === '\n') break;
        i += 1;
      }
      markCode(segStart, i);
      continue;
    }

    // Normal code run
    const segStart = i;
    while (i < end) {
      const c = code[i];
      const n = code[i + 1];
      if (
        c === ' ' || c === '\t' || c === '\r' || c === '\n'
        || c === '"' || c === "'"
        || (c === '/' && (n === '/' || n === '*'))
      ) {
        break;
      }
      i += 1;
    }
    markCode(segStart, i);
  }

  return {
    hasCode,
    firstCodeStart: hasCode ? firstCodeStart : start,
    lastCodeEnd: hasCode ? lastCodeEnd : start,
    onlyTrivia: !hasCode,
    cleanText: codeParts.join(' ').replace(/\s+/g, ' ').trim(),
  };
}

function getLeadingIdentifierRange(code, from, maxEnd) {
  let start = Math.max(0, from);
  while (start < maxEnd && /\s/.test(code[start])) start += 1;
  let end = start;
  while (end < maxEnd && /[A-Za-z0-9_$]/.test(code[end])) end += 1;
  return { start, end: end > start ? end : Math.min(code.length, start + 1) };
}

function isCommentNodeName(name) {
  return name === 'LineComment' || name === 'BlockComment' || name === 'Comment';
}

function describeLezerError(node, code, language, cFamily = false) {
  const parentName = node.node.parent?.name || '';
  let prevSibling = node.node.prevSibling;
  while (prevSibling && isCommentNodeName(prevSibling.name)) {
    prevSibling = prevSibling.prevSibling;
  }

  const nearInfo = cFamily
    ? inspectCFamilyCodeSpan(code, Math.max(0, node.from), Math.min(code.length, Math.max(node.to, node.from + 12)), language)
    : null;
  const rawNear = cFamily
    ? nearInfo.cleanText
    : code.slice(Math.max(0, node.from), Math.min(code.length, Math.max(node.to, node.from + 12)))
      .replace(/\s+/g, ' ')
      .trim();
  // Keep `near` concise and on the offending line rather than trailing closing braces.
  const firstNlInSlice = code.slice(Math.max(0, node.from), Math.min(code.length, Math.max(node.to, node.from + 12))).indexOf('\n');
  const near = firstNlInSlice >= 0
    ? (cFamily
      ? inspectCFamilyCodeSpan(code, Math.max(0, node.from), Math.max(0, node.from) + firstNlInSlice, language).cleanText
      : code.slice(Math.max(0, node.from), Math.max(0, node.from) + firstNlInSlice).trim())
    : rawNear;

  if (language === 'python') {
    if (parentName === 'Body') return 'Expected an indented block (check indentation after ":").';
    if (parentName === 'IfStatement' || parentName === 'ForStatement' || parentName === 'WhileStatement' || parentName === 'FunctionDefinition' || parentName === 'ClassDefinition') {
      return `Invalid syntax in ${parentName.replace(/([A-Z])/g, ' $1').trim().toLowerCase()} (check ":" and indentation).`;
    }
    if (parentName === 'ArgList' || parentName === 'ParamList' || parentName === 'TupleExpression') {
      return 'Invalid syntax inside parentheses (check commas and closing ")").';
    }
    if (parentName === 'AssignStatement') return 'Invalid assignment expression.';
    return near ? `Invalid Python syntax near "${near}".` : 'Invalid Python syntax.';
  }

  if (
    parentName === 'LocalVariableDeclaration'
    || parentName === 'ExpressionStatement'
    || parentName === 'ReturnStatement'
    || parentName === 'Declaration'
    || parentName === 'FieldDeclaration'
    || parentName === 'ImportDeclaration'
    || parentName === 'PackageDeclaration'
    || parentName === 'ThrowStatement'
  ) {
    const prevClean = prevSibling
      ? (cFamily
        ? inspectCFamilyCodeSpan(code, prevSibling.from, prevSibling.to, language).cleanText
        : code.slice(prevSibling.from, prevSibling.to).replace(/\s+/g, ' ').trim())
      : '';
    if (prevClean && !prevClean.endsWith(';') && !prevClean.endsWith('}')) {
      const langDisplay = language === 'java' ? 'Java' : language === 'cpp' ? 'C++' : 'C';
      if (parentName === 'ExpressionStatement' && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(prevClean)) {
        return `Invalid ${langDisplay} statement. Check the variable, type, or semicolon.`;
      }
      return `Missing ";" or invalid syntax after "${prevClean.slice(-24)}".`;
    }
    return `Invalid syntax in ${parentName.replace(/([A-Z])/g, ' $1').trim().toLowerCase()}.`;
  }
  if (parentName === 'Block' || parentName === 'ClassBody' || parentName === 'CompoundStatement') {
    return near ? `Unexpected syntax "${near}" in block.` : 'Unexpected syntax in block (check missing ";" or braces).';
  }
  if (parentName === 'ArgList' || parentName === 'ArgumentList' || parentName === 'FormalParameters' || parentName === 'ParameterList') {
    return 'Invalid syntax in parameter/argument list (check commas and parentheses).';
  }
  if (parentName === 'ParenthesizedExpression') {
    return 'Invalid expression inside parentheses.';
  }
  if (parentName === 'IfStatement' || parentName === 'ForStatement' || parentName === 'WhileStatement') {
    return `Malformed ${parentName.replace('Statement', '').toLowerCase()} statement.`;
  }
  return near ? `Syntax error near "${near}".` : 'Syntax error.';
}

async function analyzeWithLezer(parserLoader, code, lineStarts, language, engineMeta, { cFamily = false } = {}) {
  const parser = await parserLoader();
  const diagnostics = [];

  if (cFamily) {
    diagnostics.push(...scanCFamilyDelimiters(code, lineStarts, language, engineMeta.id));
  }

  const coveredErrorLines = new Set(diagnostics.map((d) => d.line));
  const langDisplay = language === 'java' ? 'Java' : language === 'cpp' ? 'C++' : 'C';
  const tree = parser.parse(code);
  const cursor = tree.cursor();
  do {
    // Catch C/C++ false negative where a missing `;` causes `int x = 5\nprintf(...)` to parse as
    // a CallExpression on a Number/String/CharLiteral or whitespace-separated UserDefinedLiteral
    if ((language === 'c' || language === 'cpp') && cursor.name === 'CallExpression') {
      const callee = cursor.node.firstChild;
      const isInvalidLiteralCall =
        callee
        && (
          callee.name === 'Number'
          || callee.name === 'String'
          || callee.name === 'CharLiteral'
          || (callee.name === 'UserDefinedLiteral' && /\s/.test(code.slice(callee.from, callee.to)))
        );
      if (isInvalidLiteralCall) {
        const rawCalleeText = code.slice(callee.from, callee.to);
        const wsIdx = callee.name === 'UserDefinedLiteral' ? rawCalleeText.search(/\s/) : -1;
        const literalEnd = wsIdx > 0 ? callee.from + wsIdx : callee.to;
        const span = inspectCFamilyCodeSpan(code, callee.from, literalEnd, language);
        const pos = offsetToLineCol(lineStarts, span.lastCodeEnd, code.length);
        if (!coveredErrorLines.has(pos.line)) {
          diagnostics.push(
            makeDiagnostic(code, lineStarts, {
              source: 'lezer',
              language,
              engine: engineMeta.id,
              severity: 'error',
              errorType: 'syntax',
              from: Math.max(callee.from, span.lastCodeEnd - 1),
              to: span.lastCodeEnd,
              line: pos.line,
              column: pos.column,
              code: 'syntax-error',
              message: `Missing ";" after "${span.cleanText.slice(-24)}".`,
            }),
          );
          coveredErrorLines.add(pos.line);
        }
      }
      continue;
    }

    if (cursor.type.isError) {
      const parentNode = cursor.node.parent;
      const parentName = parentNode?.name || '';
      const rawPos = offsetToLineCol(lineStarts, cursor.from, code.length);
      let from = cursor.from;
      let to = cursor.to;
      let line = rawPos.line;
      let column = rawPos.column;
      let message = describeLezerError(cursor, code, language, cFamily);

      // Case 1 (C/C++/Java): Error swallowed inside an Identifier node (e.g. `h\n// comment\nreturn 0;`)
      if (cFamily && parentNode && (parentName === 'Identifier' || parentName === 'TypeIdentifier' || parentName === 'FieldIdentifier')) {
        const idRange = getLeadingIdentifierRange(code, parentNode.from, parentNode.to);
        const idPos = offsetToLineCol(lineStarts, idRange.start, code.length);
        if (coveredErrorLines.has(idPos.line)) {
          continue;
        }
        from = idRange.start;
        to = idRange.end;
        line = idPos.line;
        column = idPos.column;
        message = `Invalid ${langDisplay} statement. Check the variable, type, or semicolon.`;
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'lezer',
            language,
            engine: engineMeta.id,
            severity: 'error',
            errorType: 'syntax',
            from,
            to,
            line,
            column,
            code: 'syntax-error',
            message,
          }),
        );
        coveredErrorLines.add(line);
        continue;
      }

      // Case 2 (C/C++): Missing ';' before '}' causes Declaration -> InitDeclarator -> InitializerList
      if (cFamily && parentNode && parentName === 'Declaration' && from === to) {
        const initDecl = parentNode.getChild('InitDeclarator');
        const initList = initDecl?.getChild('InitializerList');
        if (initList) {
          let lastChild = initList.lastChild;
          while (lastChild && (lastChild.name === '}' || isCommentNodeName(lastChild.name))) {
            lastChild = lastChild.prevSibling;
          }
          if (lastChild && lastChild.name !== '{') {
            const span = inspectCFamilyCodeSpan(code, lastChild.from, lastChild.to, language);
            if (span.hasCode) {
              const targetPos = offsetToLineCol(lineStarts, span.lastCodeEnd, code.length);
              if (coveredErrorLines.has(targetPos.line)) continue;
              from = Math.max(span.firstCodeStart, span.lastCodeEnd - 1);
              to = span.lastCodeEnd;
              line = targetPos.line;
              column = targetPos.column;
              message = `Missing ";" after "${span.cleanText.slice(-24)}".`;
              diagnostics.push(
                makeDiagnostic(code, lineStarts, {
                  source: 'lezer',
                  language,
                  engine: engineMeta.id,
                  severity: 'error',
                  errorType: 'syntax',
                  from,
                  to,
                  line,
                  column,
                  code: 'syntax-error',
                  message,
                }),
              );
              coveredErrorLines.add(line);
              continue;
            }
          }
        }
      }

      // Case 3 (Java/C/C++): Skip trivia/comments backwards onto the real offending code token.
      // Lezer includes trailing whitespace and LineComment/BlockComment inside prevSibling's span,
      // and places zero-width missing-";" errors after comments instead of on the statement line.
      if (cFamily && from > 0) {
        let prev = cursor.node.prevSibling;
        while (prev && isCommentNodeName(prev.name)) {
          prev = prev.prevSibling;
        }
        if (prev && prev.to <= from) {
          const span = inspectCFamilyCodeSpan(code, prev.from, prev.to, language);
          const gapSlice = code.slice(span.lastCodeEnd, from);
          const gapOnlyTrivia = inspectCFamilyCodeSpan(code, span.lastCodeEnd, from, language).onlyTrivia;
          const gapHasComment = gapSlice.includes('//') || gapSlice.includes('/*');
          const prevEndPos = offsetToLineCol(lineStarts, span.lastCodeEnd, code.length);
          const nextNonWs = code.slice(from).match(/^\s*(\S)/)?.[1] || '';
          const isSameLineMissingIdent =
            prevEndPos.line === rawPos.line
            && !gapHasComment
            && (nextNonWs === '=' || nextNonWs === ',' || nextNonWs === ')' || nextNonWs === ';');
          const shouldSnap =
            span.hasCode
            && gapOnlyTrivia
            && !isSameLineMissingIdent
            && (from === to || message.startsWith('Missing ";') || gapHasComment);
          if (shouldSnap) {
            if (parentName === 'ExpressionStatement' && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(span.cleanText)) {
              const idPos = offsetToLineCol(lineStarts, span.firstCodeStart, code.length);
              from = span.firstCodeStart;
              to = span.lastCodeEnd;
              line = idPos.line;
              column = idPos.column;
              message = `Invalid ${langDisplay} statement. Check the variable, type, or semicolon.`;
            } else if (prevEndPos.line < rawPos.line || from === to || gapHasComment) {
              from = Math.max(span.firstCodeStart, span.lastCodeEnd - 1);
              to = span.lastCodeEnd;
              line = prevEndPos.line;
              column = prevEndPos.column;
            }
          } else if (isSameLineMissingIdent && from === to) {
            // Point directly at the unexpected token on the same line (e.g. `=` in `int = 5;`)
            const wsLen = (code.slice(from).match(/^\s*/) || [''])[0].length;
            const tokPos = offsetToLineCol(lineStarts, from + wsLen, code.length);
            from += wsLen;
            to = Math.min(code.length, from + 1);
            line = tokPos.line;
            column = tokPos.column;
          }
        }
      }

      // Skip duplicate generic Lezer error right on top of a more specific delimiter/string/line error
      if (coveredErrorLines.has(line)) {
        continue;
      }

      diagnostics.push(
        makeDiagnostic(code, lineStarts, {
          source: 'lezer',
          language,
          engine: engineMeta.id,
          severity: 'error',
          errorType: 'syntax',
          from,
          to,
          line,
          column,
          code: 'syntax-error',
          message,
        }),
      );
      coveredErrorLines.add(line);
    }
  } while (cursor.next());

  const { items, truncated } = sortAndCapDiagnostics(diagnostics);
  return {
    language,
    engine: engineMeta.id,
    engineLabel: engineMeta.label,
    scopeNote: engineMeta.scopeNote,
    semantic: engineMeta.semantic,
    truncated,
    diagnostics: items,
  };
}

async function analyzeJavaScript(code, lineStarts) {
  const engineMeta = ENGINE_METADATA.javascript;
  const acorn = await getAcorn();
  const diagnostics = [];

  const parseOptions = (sourceType) => ({
    ecmaVersion: 'latest',
    sourceType,
    allowReturnOutsideFunction: false,
    allowAwaitOutsideFunction: false,
    locations: true,
    ranges: true,
  });

  let acornError = null;
  let parsedAst = null;
  let usedSourceType = 'script';
  try {
    parsedAst = acorn.parse(code, parseOptions('script'));
  } catch (err) {
    if (String(err?.message || '').includes("sourceType: module")) {
      try {
        parsedAst = acorn.parse(code, parseOptions('module'));
        usedSourceType = 'module';
      } catch (modErr) {
        acornError = modErr;
      }
    } else {
      acornError = err;
    }
  }

  if (parsedAst) {
    parsedAst.sourceType = usedSourceType;
    diagnostics.push(...analyzeJsSemantics(parsedAst, code, lineStarts, engineMeta.id));
  }

  if (acornError) {
    const cleanMsg = String(acornError.message || 'JavaScript syntax error').replace(/\s*\(\d+:\d+\)\s*$/, '').trim();
    const line = acornError.loc?.line || 1;
    const col = (acornError.loc?.column ?? 0) + 1;
    diagnostics.push(
      makeDiagnostic(code, lineStarts, {
        source: 'acorn',
        language: 'javascript',
        engine: engineMeta.id,
        severity: 'error',
        errorType: 'syntax',
        from: typeof acornError.pos === 'number' ? acornError.pos : undefined,
        line,
        column: col,
        code: 'js-syntax-error',
        message: cleanMsg,
      }),
    );

    // Run @lezer/javascript recovery to catch additional simultaneous errors on other lines
    try {
      const lezerParser = await getLezerJs();
      const tree = lezerParser.parse(code);
      const cursor = tree.cursor();
      const occupiedLines = new Set([line]);
      do {
        if (cursor.type.isError) {
          const pos = offsetToLineCol(lineStarts, cursor.from, code.length);
          if (!occupiedLines.has(pos.line)) {
            occupiedLines.add(pos.line);
            diagnostics.push(
              makeDiagnostic(code, lineStarts, {
                source: 'lezer',
                language: 'javascript',
                engine: engineMeta.id,
                severity: 'error',
                errorType: 'syntax',
                from: cursor.from,
                to: cursor.to,
                code: 'js-parse-error',
                message: describeLezerError(cursor, code, 'javascript'),
              }),
            );
          }
        }
      } while (cursor.next());
    } catch {
      // Acorn error is already captured cleanly
    }
  }

  const { items, truncated } = sortAndCapDiagnostics(diagnostics);
  return {
    language: 'javascript',
    engine: engineMeta.id,
    engineLabel: engineMeta.label,
    scopeNote: engineMeta.scopeNote,
    semantic: engineMeta.semantic,
    truncated,
    diagnostics: items,
  };
}

/**
 * Splits a SQL buffer into statements while respecting strings, backticks, and comments.
 * Returns `{ text, startOffset }` preserving exact document offsets for error reporting.
 */
function splitSqlStatements(code) {
  const statements = [];
  let start = 0;
  let i = 0;
  const len = code.length;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inLineComment = false;
  let inBlockComment = false;

  const pushSlice = (endIdx) => {
    const raw = code.slice(start, endIdx);
    // Find first non-whitespace, non-comment character offset
    let j = 0;
    let hasCode = false;
    while (j < raw.length) {
      const ch = raw[j];
      const next = raw[j + 1];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        j += 1;
      } else if (ch === '-' && next === '-') {
        while (j < raw.length && raw[j] !== '\n') j += 1;
      } else if (ch === '#') {
        while (j < raw.length && raw[j] !== '\n') j += 1;
      } else if (ch === '/' && next === '*') {
        j += 2;
        while (j < raw.length && !(raw[j] === '*' && raw[j + 1] === '/')) j += 1;
        j += 2;
      } else {
        hasCode = true;
        break;
      }
    }
    if (hasCode) {
      // Walk the slice once (respecting strings/backticks/comments) to find the true end
      // of SQL code so trailing comments never receive "end of input" syntax errors.
      const slice = raw.slice(j);
      let k = 0;
      let lastSqlEnd = 0;
      let sSingle = false;
      let sDouble = false;
      let sBacktick = false;
      while (k < slice.length) {
        const c = slice[k];
        const n = slice[k + 1];
        if (sSingle) {
          if (c === '\\' && k + 1 < slice.length) { k += 2; lastSqlEnd = k; continue; }
          if (c === "'" && n === "'") { k += 2; lastSqlEnd = k; continue; }
          if (c === "'") sSingle = false;
          k += 1;
          lastSqlEnd = k;
          continue;
        }
        if (sDouble) {
          if (c === '\\' && k + 1 < slice.length) { k += 2; lastSqlEnd = k; continue; }
          if (c === '"' && n === '"') { k += 2; lastSqlEnd = k; continue; }
          if (c === '"') sDouble = false;
          k += 1;
          lastSqlEnd = k;
          continue;
        }
        if (sBacktick) {
          if (c === '`') sBacktick = false;
          k += 1;
          lastSqlEnd = k;
          continue;
        }
        if (c === ' ' || c === '\t' || c === '\r' || c === '\n') {
          k += 1;
          continue;
        }
        if (c === '-' && n === '-') {
          while (k < slice.length && slice[k] !== '\n') k += 1;
          continue;
        }
        if (c === '#') {
          while (k < slice.length && slice[k] !== '\n') k += 1;
          continue;
        }
        if (c === '/' && n === '*') {
          k += 2;
          while (k < slice.length && !(slice[k] === '*' && slice[k + 1] === '/')) k += 1;
          k += 2;
          continue;
        }
        if (c === "'") { sSingle = true; k += 1; lastSqlEnd = k; continue; }
        if (c === '"') { sDouble = true; k += 1; lastSqlEnd = k; continue; }
        if (c === '`') { sBacktick = true; k += 1; lastSqlEnd = k; continue; }
        k += 1;
        lastSqlEnd = k;
      }
      if (lastSqlEnd > 0) {
        statements.push({
          text: slice.slice(0, lastSqlEnd),
          startOffset: start + j,
        });
      }
    }
  };

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];
    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      i += 1;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 2;
        continue;
      }
      i += 1;
      continue;
    }
    if (inSingle) {
      if (ch === '\\' && i + 1 < len) {
        i += 2;
        continue;
      }
      if (ch === "'" && next === "'") {
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i += 1;
      continue;
    }
    if (inDouble) {
      if (ch === '\\' && i + 1 < len) {
        i += 2;
        continue;
      }
      if (ch === '"' && next === '"') {
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i += 1;
      continue;
    }
    if (inBacktick) {
      if (ch === '`') inBacktick = false;
      i += 1;
      continue;
    }
    if (ch === '-' && next === '-') {
      inLineComment = true;
      i += 2;
      continue;
    }
    if (ch === '#') {
      inLineComment = true;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i += 2;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      i += 1;
      continue;
    }
    if (ch === '`') {
      inBacktick = true;
      i += 1;
      continue;
    }
    if (ch === ';') {
      pushSlice(i);
      start = i + 1;
    }
    i += 1;
  }

  pushSlice(len);
  return {
    statements,
    unclosed: inSingle ? "'" : inDouble ? '"' : inBacktick ? '`' : inBlockComment ? '/*' : null,
  };
}

function formatSqlErrorMessage(rawMessage) {
  const clean = String(rawMessage || '').trim();
  if (/but end of input found/i.test(clean)) {
    return 'Incomplete SQL statement. Check for a missing expression, table name, or clause.';
  }
  const unexpectedMatch = /but\s+("([^"]*)"|'([^']*)')\s+found\.?$/i.exec(clean);
  if (unexpectedMatch) {
    const token = unexpectedMatch[2] ?? unexpectedMatch[3] ?? '';
    return `Unexpected "${token}" in SQL query. Check keywords, commas, and punctuation.`;
  }
  if (clean.length > 140) {
    return 'Invalid SQL syntax. Check keywords, table names, and punctuation.';
  }
  return clean || 'Invalid SQL syntax.';
}

async function analyzeSql(code, lineStarts, context = {}) {
  const engineMeta = ENGINE_METADATA.sql;
  const parser = await getMysqlParser();
  const schemaMap = parseSchemaTablesMap(context?.schemaSummaryJson);
  const diagnostics = [];

  const { statements, unclosed } = splitSqlStatements(code);
  if (unclosed) {
    diagnostics.push(
      makeDiagnostic(code, lineStarts, {
        source: 'lexical',
        language: 'sql',
        engine: engineMeta.id,
        severity: 'error',
        errorType: 'syntax',
        from: Math.max(0, code.length - 1),
        to: code.length,
        code: 'sql-unclosed-token',
        message: unclosed === '/*'
          ? 'Unclosed SQL block comment (missing "*/").'
          : `Unclosed SQL delimiter (${unclosed}).`,
      }),
    );
  }

  for (const stmt of statements) {
    try {
      const ast = parser.astify(stmt.text, { database: 'MySQL' });
      if (schemaMap) {
        diagnostics.push(
          ...validateSqlAstAgainstSchema({
            ast,
            stmtText: stmt.text,
            stmtStartOffset: stmt.startOffset,
            fullCode: code,
            lineStarts,
            schemaMap,
            engineId: engineMeta.id,
          }),
        );
      }
    } catch (err) {
      const locOffset =
        typeof err?.location?.start?.offset === 'number'
          ? Math.min(stmt.startOffset + err.location.start.offset, stmt.startOffset + stmt.text.length)
          : stmt.startOffset;
      const pos = offsetToLineCol(lineStarts, locOffset, code.length);
      const friendlyMsg = formatSqlErrorMessage(err?.message);
      diagnostics.push(
        makeDiagnostic(code, lineStarts, {
          source: 'node-sql-parser',
          language: 'sql',
          engine: engineMeta.id,
          severity: 'error',
          errorType: 'syntax',
          from: locOffset,
          line: pos.line,
          column: pos.column,
          code: 'mysql-syntax-error',
          message: friendlyMsg,
        }),
      );
    }
  }

  const { items, truncated } = sortAndCapDiagnostics(diagnostics);
  return {
    language: 'sql',
    engine: engineMeta.id,
    engineLabel: engineMeta.label,
    scopeNote: engineMeta.scopeNote,
    semantic: engineMeta.semantic,
    truncated,
    diagnostics: items,
  };
}

async function analyzeHtml(code, lineStarts) {
  const engineMeta = ENGINE_METADATA.html;
  const parse5 = await getParse5();
  const diagnostics = [];

  const isFullDocument = /^\s*(?:<!--[\s\S]*?-->\s*)*(?:<!doctype|<html\b)/i.test(code);
  const parseErrors = [];
  const parseOpts = {
    sourceCodeLocationInfo: true,
    onParseError: (err) => parseErrors.push(err),
  };

  const doc = isFullDocument ? parse5.parse(code, parseOpts) : parse5.parseFragment(code, parseOpts);

  for (const err of parseErrors) {
    const friendly = HTML_PARSE_ERROR_MESSAGES[err.code] || `HTML syntax error (${err.code}).`;
    diagnostics.push(
      makeDiagnostic(code, lineStarts, {
        source: 'parse5',
        language: 'html',
        engine: engineMeta.id,
        severity: 'error',
        errorType: 'syntax',
        from: typeof err.startOffset === 'number' ? err.startOffset : undefined,
        to: typeof err.endOffset === 'number' ? err.endOffset : undefined,
        line: err.startLine || 1,
        column: err.startCol || 1,
        endLine: err.endLine || err.startLine || 1,
        endColumn: err.endCol || (err.startCol || 1) + 1,
        code: err.code,
        message: friendly,
      }),
    );
  }

  // Structural check via parse5 AST sourceCodeLocationInfo + basic accessibility warnings
  const seenIds = new Map();
  const walk = (node) => {
    if (node.tagName && node.namespaceURI === 'http://www.w3.org/1999/xhtml') {
      const tag = node.tagName.toLowerCase();
      const loc = node.sourceCodeLocation;
      if (
        loc?.startTag
        && !loc.endTag
        && !HTML_VOID_ELEMENTS.has(tag)
        && !HTML_OPTIONAL_END_ELEMENTS.has(tag)
      ) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'parse5-ast',
            language: 'html',
            engine: engineMeta.id,
            severity: 'error',
            errorType: 'syntax',
            from: loc.startTag.startOffset,
            to: loc.startTag.endOffset,
            line: loc.startTag.startLine,
            column: loc.startTag.startCol,
            endLine: loc.startTag.endLine,
            endColumn: loc.startTag.endCol,
            code: 'missing-end-tag',
            message: `Unclosed <${tag}> element (missing closing </${tag}> tag).`,
          }),
        );
      }

      // Check duplicate id attribute (non-blocking warning) & img missing alt (warning)
      if (Array.isArray(node.attrs)) {
        const idAttr = node.attrs.find((a) => a.name === 'id' && a.value.trim());
        if (idAttr && loc?.startTag) {
          const val = idAttr.value.trim();
          if (seenIds.has(val)) {
            diagnostics.push(
              makeDiagnostic(code, lineStarts, {
                source: 'parse5-ast',
                language: 'html',
                engine: engineMeta.id,
                severity: 'warning',
                errorType: 'warning',
                from: loc.startTag.startOffset,
                to: loc.startTag.endOffset,
                line: loc.startTag.startLine,
                column: loc.startTag.startCol,
                code: 'duplicate-id',
                message: `Duplicate id="${val}" (already used on line ${seenIds.get(val)}).`,
              }),
            );
          } else {
            seenIds.set(val, loc.startTag.startLine);
          }
        }
        if (tag === 'img' && loc?.startTag && !node.attrs.some((a) => a.name === 'alt')) {
          diagnostics.push(
            makeDiagnostic(code, lineStarts, {
              source: 'parse5-ast',
              language: 'html',
              engine: engineMeta.id,
              severity: 'warning',
              errorType: 'warning',
              from: loc.startTag.startOffset,
              to: loc.startTag.endOffset,
              line: loc.startTag.startLine,
              column: loc.startTag.startCol,
              code: 'img-missing-alt',
              message: '<img> element is missing an "alt" attribute for accessibility.',
            }),
          );
        }
      }
    }
    if (Array.isArray(node.childNodes)) {
      for (const child of node.childNodes) walk(child);
    }
  };
  walk(doc);

  const { items, truncated } = sortAndCapDiagnostics(diagnostics);
  return {
    language: 'html',
    engine: engineMeta.id,
    engineLabel: engineMeta.label,
    scopeNote: engineMeta.scopeNote,
    semantic: engineMeta.semantic,
    truncated,
    diagnostics: items,
  };
}

function scanCssDelimiters(code, lineStarts, engineId) {
  const diagnostics = [];
  const stack = [];
  let i = 0;
  const len = code.length;
  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];
    if (ch === '/' && next === '*') {
      const start = i;
      i += 2;
      let closed = false;
      while (i < len) {
        if (code[i] === '*' && code[i + 1] === '/') {
          i += 2;
          closed = true;
          break;
        }
        i += 1;
      }
      if (!closed) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'lexical',
            language: 'css',
            engine: engineId,
            severity: 'error',
            errorType: 'syntax',
            from: start,
            to: Math.min(len, start + 2),
            code: 'css-unclosed-comment',
            message: 'Unclosed CSS comment (missing "*/").',
          }),
        );
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      const start = i;
      i += 1;
      let closed = false;
      while (i < len) {
        if (code[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (code[i] === q) {
          i += 1;
          closed = true;
          break;
        }
        if (code[i] === '\n') break;
        i += 1;
      }
      if (!closed) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'lexical',
            language: 'css',
            engine: engineId,
            severity: 'error',
            errorType: 'syntax',
            from: start,
            to: i,
            code: 'css-unclosed-string',
            message: 'Unclosed CSS string literal.',
          }),
        );
      }
      continue;
    }
    if (ch === '{') {
      stack.push(i);
    } else if (ch === '}') {
      if (stack.length === 0) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'lexical',
            language: 'css',
            engine: engineId,
            severity: 'error',
            errorType: 'syntax',
            from: i,
            to: i + 1,
            code: 'css-unmatched-brace',
            message: 'Unmatched closing "}" brace.',
          }),
        );
      } else {
        stack.pop();
      }
    }
    i += 1;
  }
  for (const offset of stack) {
    diagnostics.push(
      makeDiagnostic(code, lineStarts, {
        source: 'lexical',
        language: 'css',
        engine: engineId,
        severity: 'error',
        errorType: 'syntax',
        from: offset,
        to: offset + 1,
        code: 'css-unclosed-brace',
        message: 'Unclosed "{" rule block (missing closing "}").',
      }),
    );
  }
  return diagnostics;
}

async function analyzeCss(code, lineStarts) {
  const engineMeta = ENGINE_METADATA.css;
  const csstree = await getCssTree();
  const diagnostics = scanCssDelimiters(code, lineStarts, engineMeta.id);
  const errorLines = new Set(diagnostics.map((d) => d.line));

  const ast = csstree.parse(code, {
    positions: true,
    parseAtrulePrelude: true,
    parseRulePrelude: true,
    parseValue: true,
    onParseError: (err) => {
      const line = err.line || 1;
      diagnostics.push(
        makeDiagnostic(code, lineStarts, {
          source: 'css-tree',
          language: 'css',
          engine: engineMeta.id,
          severity: 'error',
          errorType: 'syntax',
          from: typeof err.offset === 'number' ? err.offset : undefined,
          line,
          column: err.column || 1,
          code: 'css-parse-error',
          message: err.message || 'CSS syntax error.',
        }),
      );
      errorLines.add(line);
    },
  });

  csstree.walk(ast, (node) => {
    if (node.type === 'Declaration') {
      const startLine = node.loc?.start?.line || 1;
      const startCol = node.loc?.start?.column || 1;
      const isEmptyValue =
        node.value?.type === 'Value'
        && node.value.children
        && node.value.children.isEmpty;
      if (isEmptyValue) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'css-tree-ast',
            language: 'css',
            engine: engineMeta.id,
            severity: 'error',
            errorType: 'syntax',
            from: node.loc?.start?.offset,
            to: node.loc?.end?.offset,
            line: startLine,
            column: startCol,
            code: 'css-empty-value',
            message: `Missing value for CSS property "${node.property}".`,
          }),
        );
        errorLines.add(startLine);
      } else if (node.value?.type === 'Raw' && !errorLines.has(startLine)) {
        const declStart = node.loc?.start?.offset;
        const declEnd = node.loc?.end?.offset;
        const rawSlice = typeof declStart === 'number' && typeof declEnd === 'number'
          ? code.slice(declStart, declEnd)
          : '';
        const firstNewline = rawSlice.indexOf('\n');
        const spansMultipleLines = firstNewline >= 0 && rawSlice.includes(':');
        const trimmedEnd = spansMultipleLines ? declStart + firstNewline : declEnd;
        const endPos = typeof trimmedEnd === 'number' ? offsetToLineCol(lineStarts, trimmedEnd, code.length) : undefined;
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'css-tree-ast',
            language: 'css',
            engine: engineMeta.id,
            severity: 'error',
            errorType: 'syntax',
            from: declStart,
            to: trimmedEnd,
            line: startLine,
            column: startCol,
            endLine: endPos?.line,
            endColumn: endPos?.column,
            code: 'css-invalid-value',
            message: spansMultipleLines
              ? `Missing ";" or invalid value for CSS property "${node.property}".`
              : `Invalid value syntax for CSS property "${node.property}".`,
          }),
        );
        errorLines.add(startLine);
      }
    } else if (node.type === 'Rule' && node.block?.children?.isEmpty && node.loc?.start) {
      diagnostics.push(
        makeDiagnostic(code, lineStarts, {
          source: 'css-tree-ast',
          language: 'css',
          engine: engineMeta.id,
          severity: 'warning',
          errorType: 'warning',
          from: node.loc.start.offset,
          to: node.loc.end?.offset,
          line: node.loc.start.line,
          column: node.loc.start.column,
          code: 'css-empty-rule',
          message: 'Empty CSS rule block.',
        }),
      );
    } else if (node.type === 'Raw' && node.loc?.start && !errorLines.has(node.loc.start.line)) {
      const snippet = String(node.value || '').trim().slice(0, 40);
      if (snippet) {
        diagnostics.push(
          makeDiagnostic(code, lineStarts, {
            source: 'css-tree-ast',
            language: 'css',
            engine: engineMeta.id,
            severity: 'error',
            errorType: 'syntax',
            from: node.loc.start.offset,
            to: node.loc.end?.offset,
            line: node.loc.start.line,
            column: node.loc.start.column,
            code: 'css-malformed-syntax',
            message: `Malformed CSS near "${snippet}".`,
          }),
        );
        errorLines.add(node.loc.start.line);
      }
    }
  });

  const { items, truncated } = sortAndCapDiagnostics(diagnostics);
  return {
    language: 'css',
    engine: engineMeta.id,
    engineLabel: engineMeta.label,
    scopeNote: engineMeta.scopeNote,
    semantic: engineMeta.semantic,
    truncated,
    diagnostics: items,
  };
}

/**
 * Runs real parser-based static diagnostics for any of CodeArena's 8 supported languages.
 * Never executes untrusted code and safely enforces the 64 KB source limit.
 */
export async function analyzeCodeSyntax(rawLanguage, rawCode, context = {}) {
  const language = normalizeLanguageId(rawLanguage);
  const code = String(rawCode ?? '');
  const lineStarts = computeLineStarts(code);

  if (code.length > MAX_SOURCE_CHARS) {
    return {
      language,
      engine: 'size-guard',
      engineLabel: 'Input Size Guard',
      scopeNote: `Diagnostics skipped above ${MAX_SOURCE_CHARS.toLocaleString()} characters to keep the editor responsive.`,
      semantic: false,
      truncated: false,
      diagnostics: [
        makeDiagnostic(code, lineStarts, {
          source: 'size-guard',
          language,
          engine: 'size-guard',
          severity: 'error',
          errorType: 'syntax',
          line: 1,
          column: 1,
          code: 'source-too-large',
          message: `Source exceeds the ${MAX_SOURCE_CHARS.toLocaleString()}-character diagnostic limit.`,
        }),
      ],
    };
  }

  if (!code.trim()) {
    const meta = ENGINE_METADATA[language] || {
      id: 'unsupported',
      label: 'Unsupported language',
      scopeNote: 'No diagnostic parser configured for this language.',
      semantic: false,
    };
    return {
      language,
      engine: meta.id,
      engineLabel: meta.label,
      scopeNote: meta.scopeNote,
      semantic: meta.semantic,
      truncated: false,
      diagnostics: [],
    };
  }

  switch (language) {
    case 'java':
      return analyzeWithLezer(getLezerJava, code, lineStarts, 'java', ENGINE_METADATA.java, { cFamily: true });
    case 'c':
      return analyzeWithLezer(getLezerCpp, code, lineStarts, 'c', ENGINE_METADATA.c, { cFamily: true });
    case 'cpp':
      return analyzeWithLezer(getLezerCpp, code, lineStarts, 'cpp', ENGINE_METADATA.cpp, { cFamily: true });
    case 'python': {
      const ruffRes = await checkPythonWithRuff(code, lineStarts, {
        wasmSource: context?.ruffWasmBytes || null,
      });
      if (ruffRes) {
        const { items, truncated } = sortAndCapDiagnostics(ruffRes.diagnostics);
        return {
          language: 'python',
          engine: ruffRes.engineMeta.id,
          engineLabel: ruffRes.engineMeta.label,
          scopeNote: ruffRes.engineMeta.scopeNote,
          semantic: ruffRes.engineMeta.semantic,
          truncated,
          diagnostics: items,
        };
      }
      return analyzeWithLezer(getLezerPython, code, lineStarts, 'python', ENGINE_METADATA.python);
    }
    case 'javascript':
      return analyzeJavaScript(code, lineStarts);
    case 'sql':
      return analyzeSql(code, lineStarts, context);
    case 'html':
      return analyzeHtml(code, lineStarts);
    case 'css':
      return analyzeCss(code, lineStarts);
    default:
      return {
        language,
        engine: 'unsupported',
        engineLabel: 'Unsupported Language',
        scopeNote: `No diagnostic parser available for "${language}".`,
        semantic: false,
        truncated: false,
        diagnostics: [],
      };
  }
}
