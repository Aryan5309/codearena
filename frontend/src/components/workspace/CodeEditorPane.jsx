import { useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { java } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { javascript } from '@codemirror/lang-javascript';
import { EditorView } from '@codemirror/view';
import { RotateCcw } from 'lucide-react';
import { WORKSPACE_LANGUAGES } from '../../utils/workspaceUtils';

const MOBILE_QUICK_KEYS = [
  { label: '{', insert: '{}' },
  { label: '}', insert: '}' },
  { label: '(', insert: '()' },
  { label: ')', insert: ')' },
  { label: ';', insert: ';' },
  { label: '"', insert: '""' },
  { label: 'Tab', insert: '    ' },
];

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
  code,
  onLanguageChange,
  onCodeChange,
  onResetCode,
}) {
  const editorViewRef = useRef(null);
  const [fontSize, setFontSize] = useState(14);
  const [confirmReset, setConfirmReset] = useState(false);

  const extensions = useMemo(() => {
    const warmEditorTheme = EditorView.theme({
      '&': {
        backgroundColor: '#FDFBF7',
        color: '#18181B',
        fontSize: `${fontSize}px`,
        fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
        height: '100%',
      },
      '.cm-content': {
        caretColor: '#D95D24',
        padding: '12px 0',
      },
      '.cm-gutters': {
        backgroundColor: '#FAF7F2',
        color: '#78716C',
        borderRight: '1px solid #E6E0D6',
      },
      '.cm-activeLine': {
        backgroundColor: 'rgba(217, 93, 36, 0.05)',
      },
      '.cm-activeLineGutter': {
        backgroundColor: 'rgba(217, 93, 36, 0.08)',
        color: '#18181B',
      },
      '&.cm-focused .cm-cursor': {
        borderLeftColor: '#D95D24',
      },
      '&.cm-focused .cm-selectionBackground, ::selection': {
        backgroundColor: 'rgba(217, 93, 36, 0.18)',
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
    const cursorOffset = snippet === '{}' || snippet === '()' || snippet === '""' ? 1 : snippet.length;

    view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + cursorOffset },
    });
    view.focus();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#FDFBF7]">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D6] bg-white px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2">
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
            className="min-h-[38px] rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#18181B] focus:border-[#D95D24] focus:outline-none"
          >
            {WORKSPACE_LANGUAGES.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>

          {confirmReset ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetCode();
                  setConfirmReset(false);
                }}
                className="min-h-[36px] rounded border border-[#D95D24] bg-[#FDF1EA] px-2.5 py-1 text-[11px] font-semibold text-[#C2410C]"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[36px] rounded border border-[#E6E0D6] bg-white px-2 py-1 text-[11px] text-[#57534E]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              aria-label="Reset starter code"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#E6E0D6] bg-white px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>

        {/* Font Size Toggle */}
        <div className="flex items-center gap-1 rounded-md border border-[#E6E0D6] bg-[#FAF7F2] p-0.5">
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.max(12, s - 1))}
            aria-label="Decrease editor font size"
            className="min-h-[32px] min-w-[32px] rounded px-2 font-mono text-xs font-medium text-[#18181B] hover:bg-white"
          >
            A-
          </button>
          <span className="px-1 font-mono text-[11px] text-[#57534E]">{fontSize}px</span>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.min(20, s + 1))}
            aria-label="Increase editor font size"
            className="min-h-[32px] min-w-[32px] rounded px-2 font-mono text-xs font-medium text-[#18181B] hover:bg-white"
          >
            A+
          </button>
        </div>
      </div>

      {/* CodeMirror 6 Surface */}
      <div className="min-h-[260px] flex-1 overflow-hidden lg:min-h-0">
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
        className="flex items-center gap-1.5 overflow-x-auto border-t border-[#E6E0D6] bg-white px-3 py-2 lg:hidden"
      >
        {MOBILE_QUICK_KEYS.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => handleInsertSymbol(item.insert)}
            className="min-h-[36px] min-w-[38px] shrink-0 rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 font-mono text-xs font-medium text-[#18181B] active:bg-[#E6E0D6]"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
