import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { java } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { javascript } from '@codemirror/lang-javascript';
import { MySQL, sql } from '@codemirror/lang-sql';
import { indentWithTab, selectAll, toggleComment } from '@codemirror/commands';
import { foldGutter, syntaxHighlighting } from '@codemirror/language';
import { oneDarkHighlightStyle } from '@codemirror/theme-one-dark';
import { EditorView, keymap } from '@codemirror/view';
import { cssLanguage, htmlLanguage, warmLightHighlightStyle } from '../../utils/webSyntaxModes';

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
  },
  ref,
) {
  const viewRef = useRef(null);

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
    insertSnippet,
  }));

  const isDark = theme === 'dark';

  const extensions = useMemo(() => {
    const langExt = buildLanguageExtension(cmMode);
    const shortcutExt = keymap.of([
      indentWithTab,
      { key: 'Mod-/', run: toggleComment },
    ]);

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
          }),
        ];

    const list = [
      langExt,
      shortcutExt,
      EditorView.scrollMargins.of(() => ({ top: 20, bottom: 20 })),
      ...baseTheme,
    ];
    if (wordWrap) {
      list.push(EditorView.lineWrapping);
    }
    if (lineNumbers) {
      list.push(foldGutter());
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
        className={`scroll-mt-[84px] min-h-0 flex-1 overflow-hidden [&_.cm-editor]:max-h-[clamp(180px,46dvh,380px)] [&_.cm-scroller]:max-h-[clamp(180px,46dvh,380px)] lg:[&_.cm-editor]:max-h-none lg:[&_.cm-scroller]:max-h-none ${isDark ? 'bg-[#18181B]' : 'bg-white'}`}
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
