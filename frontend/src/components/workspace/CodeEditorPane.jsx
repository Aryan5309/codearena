import { useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { java } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { javascript } from '@codemirror/lang-javascript';
import { EditorView } from '@codemirror/view';
import { Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { WORKSPACE_LANGUAGES } from '../../utils/workspaceUtils';

const FONT_SIZE_PRESETS = [13, 14, 16];

const MOBILE_QUICK_KEYS = [
  { label: '{', insert: '{}' },
  { label: '}', insert: '}' },
  { label: '(', insert: '()' },
  { label: ')', insert: ')' },
  { label: ';', insert: ';' },
  { label: '"', insert: '""' },
  { label: 'Tab', insert: '    ' },
];

const LANGUAGE_FILENAMES = {
  java: 'Main.java',
  python: 'solution.py',
  cpp: 'main.cpp',
  c: 'main.c',
  javascript: 'solution.js',
};

function getLanguageExtension(language) {
  switch (language) {
    case 'java':
      return java();
    case 'python':
      return python();
    case 'cpp':
    case 'c':
      return cpp();
    case 'javascript':
    default:
      return javascript();
  }
}

export default function CodeEditorPane({
  language,
  onLanguageChange,
  code,
  onCodeChange,
  onResetCode,
  isExpanded = false,
  onToggleExpand,
}) {
  const editorViewRef = useRef(null);
  const [fontSize, setFontSize] = useState(14);
  const [confirmReset, setConfirmReset] = useState(false);

  const extensions = useMemo(() => {
    const warmEditorTheme = EditorView.theme({
      '&': {
        backgroundColor: '#FFFFFF',
        color: '#18181B',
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
        minHeight: '360px',
      },
      '.cm-gutters': {
        backgroundColor: '#FAF7F2',
        color: '#57534E',
        borderRight: '1px solid #E6E0D6',
        minWidth: '42px',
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
    });

    return [getLanguageExtension(language), warmEditorTheme];
  }, [language, fontSize]);

  const handleInsertSymbol = (snippet) => {
    const view = editorViewRef.current;
    if (!view) {
      onCodeChange(`${code}${snippet}`);
      return;
    }

    const { from, to } = view.state.selection.main;
    const cursorOffset =
      snippet === '{}' || snippet === '()' || snippet === '""' ? 1 : snippet.length;

    view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + cursorOffset },
    });
    view.focus();
  };

  const fileName = LANGUAGE_FILENAMES[language] || 'Main.java';

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D6] bg-[#FDFBF7] px-3 py-2.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <div>
            <label htmlFor="workspace-language" className="sr-only">
              Programming language
            </label>
            <select
              id="workspace-language"
              value={language}
              onChange={(e) => {
                setConfirmReset(false);
                onLanguageChange(e.target.value);
              }}
              className="min-h-[36px] rounded-lg border border-[#E6E0D6] bg-white px-2.5 py-1.5 font-mono text-xs font-medium text-[#18181B] transition-colors duration-200 focus:border-[#D95D24] focus:outline-none sm:px-3"
            >
              {WORKSPACE_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <span className="hidden items-center rounded-md border border-[#E6E0D6] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#57534E] sm:inline-flex">
            {fileName}
          </span>
        </div>

        {/* Right Controls: Font Size Presets + Reset + Expand */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Editor font size"
            className="inline-flex items-center gap-0.5 rounded-lg border border-[#E6E0D6] bg-white p-0.5"
          >
            <span className="px-1.5 font-mono text-[10px] font-semibold text-[#57534E]">
              Aa
            </span>
            {FONT_SIZE_PRESETS.map((size) => {
              const active = fontSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => setFontSize(size)}
                  aria-pressed={active}
                  className={[
                    'min-h-[30px] rounded px-2 font-mono text-[11px] font-medium tabular-nums transition-colors',
                    active
                      ? 'bg-[#18181B] text-white'
                      : 'text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#18181B]',
                  ].join(' ')}
                >
                  {size}px
                </button>
              );
            })}
          </div>

          {confirmReset ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetCode();
                  setConfirmReset(false);
                }}
                className="min-h-[34px] rounded-lg border border-[#D95D24] bg-[#FDF1EA] px-2.5 py-1 text-[11px] font-semibold text-[#C2410C]"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[34px] rounded-lg border border-[#E6E0D6] bg-white px-2 py-1 text-[11px] text-[#57534E]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              aria-label="Reset starter code"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-2.5 py-1 text-xs font-medium text-[#57534E] transition-colors duration-200 hover:border-[#18181B] hover:text-[#18181B]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={isExpanded ? 'Exit fullscreen editor' : 'Expand editor'}
              aria-pressed={isExpanded}
              className="hidden min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-2.5 py-1 text-xs font-medium text-[#57534E] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24] lg:inline-flex"
            >
              {isExpanded ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Expand</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Spacious CodeMirror 6 Surface */}
      <div className="min-h-[380px] flex-1 overflow-hidden bg-white lg:min-h-[380px]">
        <CodeMirror
          value={code}
          height="100%"
          extensions={extensions}
          onChange={(value) => onCodeChange(value)}
          onCreateEditor={(view) => {
            editorViewRef.current = view;
          }}
          basicSetup={{
            lineNumbers: true,
            highlightActiveLineGutter: true,
            foldGutter: false,
            autocompletion: true,
            indentOnInput: true,
          }}
          className="h-full"
        />
      </div>

      {/* Mobile Quick-Insert Symbol Helper Bar */}
      <div
        aria-label="Quick code symbols"
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-[#E6E0D6] bg-[#FDFBF7] px-3 py-2 lg:hidden"
      >
        {MOBILE_QUICK_KEYS.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => handleInsertSymbol(item.insert)}
            className="min-h-[38px] min-w-[40px] shrink-0 rounded-md border border-[#E6E0D6] bg-white px-2.5 font-mono text-xs font-medium text-[#18181B] transition-colors duration-150 active:border-[#D95D24] active:bg-[#FDF1EA]"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
