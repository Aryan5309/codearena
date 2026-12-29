import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { java } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { javascript } from '@codemirror/lang-javascript';
import { MySQL, sql } from '@codemirror/lang-sql';
import { indentWithTab, selectAll, toggleComment } from '@codemirror/commands';
import { foldGutter, syntaxHighlighting } from '@codemirror/language';
import { lintGutter, setDiagnostics } from '@codemirror/lint';
import { oneDarkHighlightStyle } from '@codemirror/theme-one-dark';
import { EditorSelection, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, WidgetType, keymap } from '@codemirror/view';
import { AlertCircle, AlertTriangle, MessageSquareCode } from 'lucide-react';
import { cssLanguage, htmlLanguage, warmLightHighlightStyle } from '../../utils/webSyntaxModes';

const setInlineLensEffect = StateEffect.define();

class InlineDiagnosticWidget extends WidgetType {
  constructor(item) {
    super();
    this.severity = item.severity || 'error';
    this.text = String(item.message || '').replace(/\s+/g, ' ').trim();
    if (this.text.length > 72) {
      this.text = `${this.text.slice(0, 69)}...`;
    }
  }

  eq(other) {
    return other.severity === this.severity && other.text === this.text;
  }

  toDOM() {
    const span = document.createElement('span');
    span.className = `cm-error-lens cm-error-lens-${this.severity}`;
    span.setAttribute('aria-hidden', 'true');
    span.textContent = `  ${this.severity === 'error' ? '✖' : this.severity === 'warning' ? '⚠' : 'ℹ'} ${this.text}`;
    return span;
  }

  ignoreEvent() {
    return true;
  }
}

const inlineLensField = StateField.define({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setInlineLensEffect)) {
        const items = Array.isArray(effect.value) ? effect.value : [];
        if (items.length === 0) return Decoration.none;

        const severityRank = { error: 0, warning: 1, info: 2 };
        const bestByLine = new Map();
        for (const item of items) {
          const lineNum = Math.max(1, Math.min(Number(item.line) || 1, tr.state.doc.lines));
          const prev = bestByLine.get(lineNum);
          if (!prev || (severityRank[item.severity] ?? 9) < (severityRank[prev.severity] ?? 9)) {
            bestByLine.set(lineNum, item);
          }
        }

        const widgets = [];
        for (const [lineNum, item] of [...bestByLine.entries()].sort((a, b) => a[0] - b[0])) {
          const line = tr.state.doc.line(lineNum);
          widgets.push(
            Decoration.widget({
              widget: new InlineDiagnosticWidget(item),
              side: 1,
            }).range(line.to),
          );
        }
        return Decoration.set(widgets, true);
      }
    }
    if (tr.docChanged) {
      return decorations.map(tr.changes);
    }
    return decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

function buildLanguageExtension(cmMode) {
  switch (cmMode) {
    case 'java':
      return java();
    case 'python':
      return python();
    case 'cpp':
      return cpp();
    case 'javascript':
      return javascript();
    case 'sql':
      return sql({ dialect: MySQL, upperCaseKeywords: true });
    case 'html':
      return htmlLanguage;
    case 'css':
      return cssLanguage;
    default:
      return javascript();
  }
}

/**
 * Centralized CodeMirror 6 wrapper supporting Java, C, C++, Python, JavaScript,
 * SQL (MySQL 8.0), HTML5, and CSS3 with stable instance lifecycle, keyboard shortcuts,
 * light/dark themes, folding, word wrap, line numbers, and mobile quick-insert keys.
 */
const CodeEditor = forwardRef(function CodeEditor(
  {
    value,
    onChange,
    cmMode = 'java',
    fontSize = 14,
    wordWrap = false,
    lineNumbers = true,
    theme = 'light',
    readOnly = false,
    minHeight = '320px',
    ariaLabel = 'Code editor',
    mobileQuickKeys = [],
    onSave = null,
    onRun = null,
    canRun = false,
    diagnostics = [],
    engineLabel = '',
  },
  ref,
) {
  const viewRef = useRef(null);
  const diagnosticsRef = useRef(diagnostics);
  const [cursorPos, setCursorPos] = useState({ line: 1, column: 1 });
  const [inlineLensEnabled, setInlineLensEnabled] = useState(true);

  useEffect(() => {
    diagnosticsRef.current = Array.isArray(diagnostics) ? diagnostics : [];
  }, [diagnostics]);

  const jumpToDiagnostic = (direction = 1) => {
    const view = viewRef.current;
    const list = diagnosticsRef.current;
    if (!view || !Array.isArray(list) || list.length === 0) return;
    const head = view.state.selection.main.head;
    const sorted = [...list].sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
    let target = sorted[0];
    if (direction >= 0) {
      target = sorted.find((d) => (d.from ?? 0) > head) || sorted[0];
    } else {
      for (let i = sorted.length - 1; i >= 0; i -= 1) {
        if ((sorted[i].from ?? 0) < head) {
          target = sorted[i];
          break;
        }
      }
      if (target === sorted[0] && (sorted[0].from ?? 0) >= head) {
        target = sorted[sorted.length - 1];
      }
    }
    const doc = view.state.doc;
    const safeLine = Math.max(1, Math.min(Number(target.line) || 1, doc.lines));
    const lineObj = doc.line(safeLine);
    const colOffset = Math.max(0, Math.min((Number(target.column) || 1) - 1, lineObj.length));
    const pos = lineObj.from + colOffset;
    view.dispatch({
      selection: EditorSelection.cursor(pos),
      effects: EditorView.scrollIntoView(pos, { y: 'center' }),
    });
    view.focus();
  };

  const syncDiagnosticsToView = (view, items, showLens = inlineLensEnabled) => {
    if (!view || !Array.isArray(items)) return;
    const docLen = view.state.doc.length;
    const cmItems = items.map((d) => {
      const from = Math.max(0, Math.min(typeof d.from === 'number' ? d.from : 0, docLen));
      const to = Math.max(from, Math.min(typeof d.to === 'number' ? d.to : from, docLen));
      return {
        from,
        to,
        severity: d.severity === 'warning' || d.severity === 'info' ? d.severity : 'error',
        source: d.source || d.engine || undefined,
        message: `${d.message}${d.line ? ` (Ln ${d.line}, Col ${d.column || 1})` : ''}`,
      };
    });
    view.dispatch(
      setDiagnostics(view.state, cmItems),
      {
        effects: setInlineLensEffect.of(showLens ? items : []),
      },
    );
  };

  useEffect(() => {
    syncDiagnosticsToView(viewRef.current, diagnostics, inlineLensEnabled);
  }, [diagnostics, inlineLensEnabled]);

  const handleKeyDownCapture = (event) => {
    const isMod = event.ctrlKey || event.metaKey;
    if (!isMod) return;
    const key = event.key.toLowerCase();
    if (key === 's') {
      event.preventDefault();
      if (!readOnly && onSave) {
        onSave();
      }
      return;
    }
    if (key === 'enter' && canRun && onRun) {
      event.preventDefault();
      onRun();
    }
  };

  const insertSnippet = (snippet) => {
    const view = viewRef.current;
    if (!view || readOnly) {
      if (!readOnly && onChange) {
        onChange(`${value || ''}${snippet}`);
      }
      return;
    }
    const { from, to } = view.state.selection.main;
    const cursorOffset =
      snippet === '{}' || snippet === '()' || snippet === '[]' || snippet === '""'
        ? 1
        : snippet === '</>'
          ? 2
          : snippet.length;
    view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + cursorOffset },
    });
    view.focus();
  };

  useImperativeHandle(ref, () => ({
    focus() {
      viewRef.current?.focus();
    },
    selectAll() {
      const view = viewRef.current;
      if (!view) return;
      selectAll(view);
      view.focus();
    },
    goToPosition(line = 1, column = 1) {
      const view = viewRef.current;
      if (!view) return;
      const doc = view.state.doc;
      const safeLineNum = Math.max(1, Math.min(Number(line) || 1, doc.lines));
      const lineObj = doc.line(safeLineNum);
      const safeColOffset = Math.max(0, Math.min((Number(column) || 1) - 1, lineObj.length));
      const pos = lineObj.from + safeColOffset;
      view.dispatch({
        selection: EditorSelection.cursor(pos),
        effects: EditorView.scrollIntoView(pos, { y: 'center' }),
      });
      view.focus();
    },
    insertSnippet,
  }));

  const isDark = theme === 'dark';

  const extensions = useMemo(() => {
    const langExt = buildLanguageExtension(cmMode);
    const shortcutExt = keymap.of([
      indentWithTab,
      { key: 'Mod-/', run: toggleComment },
      {
        key: 'F8',
        run: () => {
          jumpToDiagnostic(1);
          return true;
        },
      },
      {
        key: 'Shift-F8',
        run: () => {
          jumpToDiagnostic(-1);
          return true;
        },
      },
    ]);

    const cursorListener = EditorView.updateListener.of((update) => {
      if (update.selectionSet || update.docChanged) {
        const head = update.state.selection.main.head;
        const lineObj = update.state.doc.lineAt(head);
        const nextLine = lineObj.number;
        const nextCol = head - lineObj.from + 1;
        setCursorPos((prev) =>
          prev.line === nextLine && prev.column === nextCol
            ? prev
            : { line: nextLine, column: nextCol },
        );
      }
    });

    const baseTheme = isDark
      ? [
          syntaxHighlighting(oneDarkHighlightStyle),
          EditorView.theme(
            {
              '&': {
                backgroundColor: '#18181B',
                color: '#FAF7F2',
                fontSize: `${fontSize}px`,
                fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
                height: '100%',
              },
              '.cm-scroller': {
                overflow: 'auto',
              },
              '.cm-content': {
                caretColor: '#D95D24',
                padding: '14px 0',
                minHeight,
              },
              '.cm-gutters': {
                backgroundColor: '#111114',
                color: '#A1A1AA',
                borderRight: '1px solid #27272A',
                minWidth: lineNumbers ? '42px' : '0',
              },
              '.cm-activeLine': {
                backgroundColor: '#27272A',
              },
              '.cm-activeLineGutter': {
                backgroundColor: 'rgba(217, 93, 36, 0.2)',
                color: '#FAF7F2',
              },
              '&.cm-focused .cm-cursor': {
                borderLeftColor: '#D95D24',
                borderLeftWidth: '2px',
              },
              '&.cm-focused .cm-selectionBackground, ::selection': {
                backgroundColor: 'rgba(217, 93, 36, 0.32)',
              },
              '.cm-lintRange-error': {
                backgroundImage: 'none',
                textDecoration: 'underline wavy #F87171',
                textUnderlineOffset: '3px',
              },
              '.cm-lintRange-warning': {
                backgroundImage: 'none',
                textDecoration: 'underline wavy #FBBF24',
                textUnderlineOffset: '3px',
              },
              '.cm-lintRange-info': {
                backgroundImage: 'none',
                textDecoration: 'underline wavy #38BDF8',
                textUnderlineOffset: '3px',
              },
              '.cm-tooltip-lint': {
                backgroundColor: '#27272A',
                color: '#FAF7F2',
                border: '1px solid #3F3F46',
                borderRadius: '8px',
                fontSize: '12px',
              },
              '.cm-error-lens': {
                fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '0.82em',
                fontStyle: 'italic',
                marginLeft: '14px',
                padding: '1px 6px',
                borderRadius: '4px',
                pointerEvents: 'none',
                userSelect: 'none',
                whiteSpace: 'nowrap',
              },
              '.cm-error-lens-error': {
                color: '#FCA5A5',
                backgroundColor: 'rgba(220, 38, 38, 0.16)',
              },
              '.cm-error-lens-warning': {
                color: '#FCD34D',
                backgroundColor: 'rgba(217, 119, 6, 0.16)',
              },
              '.cm-error-lens-info': {
                color: '#7DD3FC',
                backgroundColor: 'rgba(2, 132, 199, 0.16)',
              },
            },
            { dark: true },
          ),
        ]
      : [
          warmLightHighlightStyle,
          EditorView.theme({
            '&': {
              backgroundColor: '#FFFFFF',
              color: '#18181B',
              fontSize: `${fontSize}px`,
              fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
              height: '100%',
            },
            '.cm-scroller': {
              overflow: 'auto',
              overscrollBehavior: 'contain',
              WebkitOverflowScrolling: 'touch',
            },
            '.cm-content': {
              caretColor: '#D95D24',
              padding: '14px 0',
              minHeight,
            },
            '.cm-gutters': {
              backgroundColor: '#FAF7F2',
              color: '#57534E',
              borderRight: '1px solid #E6E0D6',
              minWidth: lineNumbers ? '42px' : '0',
            },
            '.cm-activeLine': {
              backgroundColor: '#FAF7F2',
            },
            '.cm-activeLineGutter': {
              backgroundColor: 'rgba(217, 93, 36, 0.08)',
              color: '#18181B',
            },
            '&.cm-focused .cm-cursor': {
              borderLeftColor: '#D95D24',
              borderLeftWidth: '2px',
            },
            '&.cm-focused .cm-selectionBackground, ::selection': {
              backgroundColor: 'rgba(217, 93, 36, 0.16)',
            },
            '.cm-lintRange-error': {
              backgroundImage: 'none',
              textDecoration: 'underline wavy #DC2626',
              textUnderlineOffset: '3px',
            },
            '.cm-lintRange-warning': {
              backgroundImage: 'none',
              textDecoration: 'underline wavy #D97706',
              textUnderlineOffset: '3px',
            },
            '.cm-lintRange-info': {
              backgroundImage: 'none',
              textDecoration: 'underline wavy #0284C7',
              textUnderlineOffset: '3px',
            },
            '.cm-tooltip-lint': {
              backgroundColor: '#FFFFFF',
              color: '#18181B',
              border: '1px solid #E6E0D6',
              borderRadius: '8px',
              fontSize: '12px',
              boxShadow: '0 8px 20px rgba(24, 24, 27, 0.10)',
            },
            '.cm-error-lens': {
              fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '0.82em',
              fontStyle: 'italic',
              marginLeft: '14px',
              padding: '1px 6px',
              borderRadius: '4px',
              pointerEvents: 'none',
              userSelect: 'none',
              whiteSpace: 'nowrap',
            },
            '.cm-error-lens-error': {
              color: '#B91C1C',
              backgroundColor: 'rgba(220, 38, 38, 0.08)',
            },
            '.cm-error-lens-warning': {
              color: '#B45309',
              backgroundColor: 'rgba(217, 119, 6, 0.09)',
            },
            '.cm-error-lens-info': {
              color: '#0369A1',
              backgroundColor: 'rgba(2, 132, 199, 0.08)',
            },
          }),
        ];

    const list = [
      langExt,
      shortcutExt,
      cursorListener,
      EditorView.scrollMargins.of(() => ({ top: 20, bottom: 20 })),
      ...baseTheme,
    ];
    if (wordWrap) {
      list.push(EditorView.lineWrapping);
    }
    if (lineNumbers) {
      list.push(foldGutter());
    }
    if (!readOnly) {
      list.push(lintGutter());
      list.push(inlineLensField);
    }
    if (readOnly) {
      list.push(EditorView.editable.of(false));
    }
    return list;
  }, [cmMode, fontSize, isDark, lineNumbers, minHeight, readOnly, wordWrap]);

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      onKeyDownCapture={handleKeyDownCapture}
    >
      <div
        role="region"
        aria-label={ariaLabel}
        className={`scroll-mt-[84px] min-h-0 flex-1 overflow-hidden [&_.cm-editor]:max-h-[clamp(180px,46dvh,380px)] [&_.cm-scroller]:max-h-[clamp(180px,46dvh,380px)] [&_.cm-error-lens]:hidden sm:[&_.cm-error-lens]:inline-block lg:[&_.cm-editor]:max-h-none lg:[&_.cm-scroller]:max-h-none ${isDark ? 'bg-[#18181B]' : 'bg-white'}`}
      >
        <CodeMirror
          value={value}
          height="100%"
          theme="none"
          extensions={extensions}
          onChange={(nextVal) => {
            if (!readOnly && onChange) {
              onChange(nextVal);
            }
          }}
          onCreateEditor={(view) => {
            viewRef.current = view;
            syncDiagnosticsToView(view, diagnostics);
          }}
          basicSetup={{
            lineNumbers,
            highlightActiveLineGutter: lineNumbers,
            foldGutter: false,
            autocompletion: !readOnly,
            indentOnInput: !readOnly,
            bracketMatching: true,
            closeBrackets: !readOnly,
            tabSize: cmMode === 'html' || cmMode === 'css' || cmMode === 'javascript' ? 2 : 4,
          }}
          className="h-full"
        />
      </div>

      {!readOnly && (
        <div
          aria-label="Editor status bar"
          className={[
            'flex shrink-0 items-center justify-between gap-2 border-t px-3 py-1 font-mono text-[10px] tabular-nums',
            isDark
              ? 'border-[#27272A] bg-[#111114] text-[#A1A1AA]'
              : 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E]',
          ].join(' ')}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span>
              Ln {cursorPos.line}, Col {cursorPos.column}
            </span>
            <button
              type="button"
              disabled={!diagnostics || diagnostics.length === 0}
              onClick={() => jumpToDiagnostic(1)}
              title={
                diagnostics?.length > 0
                  ? 'Jump to next diagnostic (F8 / Shift+F8)'
                  : 'No errors or warnings'
              }
              className="inline-flex items-center gap-1.5 rounded px-1 py-0.5 transition-colors hover:bg-black/5 disabled:cursor-default disabled:opacity-80"
            >
              <span className={diagnostics?.some((d) => d.severity === 'error') ? (isDark ? 'text-rose-400' : 'text-rose-700') : ''}>
                <AlertCircle className="mr-0.5 inline h-3 w-3 align-[-2px]" aria-hidden="true" />
                {diagnostics ? diagnostics.filter((d) => d.severity === 'error').length : 0}
              </span>
              <span className={diagnostics?.some((d) => d.severity === 'warning') ? (isDark ? 'text-amber-300' : 'text-amber-700') : ''}>
                <AlertTriangle className="mr-0.5 inline h-3 w-3 align-[-2px]" aria-hidden="true" />
                {diagnostics ? diagnostics.filter((d) => d.severity === 'warning').length : 0}
              </span>
            </button>
            <span className="hidden text-[#78716C] md:inline">F8 Next</span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setInlineLensEnabled((prev) => !prev)}
              aria-pressed={inlineLensEnabled}
              title={inlineLensEnabled ? 'Hide inline error hints' : 'Show inline error hints'}
              className={[
                'hidden items-center gap-1 rounded px-1.5 py-0.5 transition-colors sm:inline-flex',
                inlineLensEnabled
                  ? isDark
                    ? 'bg-[#27272A] text-[#FAF7F2]'
                    : 'bg-[#E6E0D6]/70 text-[#18181B]'
                  : 'opacity-70 hover:opacity-100',
              ].join(' ')}
            >
              <MessageSquareCode className="h-3 w-3" aria-hidden="true" />
              <span>Inline</span>
            </button>
            <span className="hidden md:inline">UTF-8</span>
            <span className="hidden sm:inline">
              Spaces: {cmMode === 'html' || cmMode === 'css' || cmMode === 'javascript' ? 2 : 4}
            </span>
            {engineLabel && <span className="hidden truncate max-w-[180px] xl:inline">{engineLabel}</span>}
          </div>
        </div>
      )}

      {!readOnly && Array.isArray(mobileQuickKeys) && mobileQuickKeys.length > 0 && (
        <div
          aria-label="Quick code symbols"
          className={[
            'no-scrollbar sticky bottom-0 z-10 flex shrink-0 items-center gap-1.5 overflow-x-auto border-t px-3 py-2 lg:hidden',
            isDark
              ? 'border-[#27272A] bg-[#111114]'
              : 'border-[#E6E0D6] bg-[#FDFBF7]',
          ].join(' ')}
        >
          {mobileQuickKeys.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => insertSnippet(item.insert)}
              className={[
                'min-h-[36px] min-w-[38px] shrink-0 rounded-md border px-2.5 font-mono text-[11px] font-medium transition-colors',
                isDark
                  ? 'border-[#3F3F46] bg-[#18181B] text-[#FAF7F2] active:border-[#D95D24]'
                  : 'border-[#E6E0D6] bg-white text-[#18181B] active:border-[#D95D24] active:bg-[#FDF1EA]',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
});

export default CodeEditor;
