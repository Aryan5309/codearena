import { useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { MySQL, sql } from '@codemirror/lang-sql';
import { EditorView } from '@codemirror/view';
import { Loader2, Play, RotateCcw, Send } from 'lucide-react';

const FONT_SIZE_PRESETS = [13, 14, 16];

const MOBILE_SQL_KEYS = [
  { label: 'SELECT', insert: 'SELECT ' },
  { label: 'FROM', insert: 'FROM ' },
  { label: 'WHERE', insert: 'WHERE ' },
  { label: '*', insert: '*' },
  { label: ';', insert: ';' },
  { label: '(', insert: '()' },
  { label: ')', insert: ')' },
];

export default function SqlEditorPane({
  query,
  onQueryChange,
  onResetQuery,
  onRun,
  onSubmit,
  busyAction = null,
}) {
  const editorViewRef = useRef(null);
  const [fontSize, setFontSize] = useState(14);
  const [confirmReset, setConfirmReset] = useState(false);

  const extensions = useMemo(() => {
    const darkTheme = EditorView.theme(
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
          minHeight: '220px',
        },
        '.cm-gutters': {
          backgroundColor: '#111114',
          color: '#71717A',
          borderRight: '1px solid #27272A',
          minWidth: '40px',
        },
        '.cm-activeLine': {
          backgroundColor: '#27272A',
        },
        '.cm-activeLineGutter': {
          backgroundColor: 'rgba(217, 93, 36, 0.16)',
          color: '#FAF7F2',
        },
        '&.cm-focused .cm-cursor': {
          borderLeftColor: '#D95D24',
          borderLeftWidth: '2px',
        },
        '&.cm-focused .cm-selectionBackground, ::selection': {
          backgroundColor: 'rgba(217, 93, 36, 0.28)',
        },
      },
      { dark: true },
    );

    return [sql({ dialect: MySQL, upperCaseKeywords: true }), darkTheme];
  }, [fontSize]);

  const handleInsert = (snippet) => {
    const view = editorViewRef.current;
    if (!view) {
      onQueryChange(`${query}${snippet}`);
      return;
    }
    const { from, to } = view.state.selection.main;
    const offset = snippet === '()' ? 1 : snippet.length;
    view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + offset },
    });
    view.focus();
  };

  const isBusy = Boolean(busyAction);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D6] bg-[#FDFBF7] px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-[#E6E0D6] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#18181B]">
            SQL · MySQL 8.0
          </span>
          <span className="hidden text-[11px] text-[#57534E] sm:inline">query.sql</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="SQL editor font size"
            className="hidden items-center gap-0.5 rounded-lg border border-[#E6E0D6] bg-white p-0.5 sm:inline-flex"
          >
            {FONT_SIZE_PRESETS.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setFontSize(size)}
                aria-pressed={fontSize === size}
                className={[
                  'min-h-[28px] rounded px-2 font-mono text-[10px] font-medium tabular-nums transition-colors',
                  fontSize === size
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#57534E] hover:bg-[#FAF7F2]',
                ].join(' ')}
              >
                {size}px
              </button>
            ))}
          </div>

          {confirmReset ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onResetQuery();
                  setConfirmReset(false);
                }}
                className="min-h-[32px] rounded-lg border border-[#D95D24] bg-[#FFF5EF] px-2.5 text-[11px] font-semibold text-[#C2410C]"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[32px] rounded-lg border border-[#E6E0D6] bg-white px-2 text-[11px] text-[#57534E]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              aria-label="Reset SQL query"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E6E0D6] bg-white px-2.5 text-xs font-medium text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* CodeMirror 6 Dark SQL Editor */}
      <div className="min-h-[240px] flex-1 overflow-hidden bg-[#18181B]">
        <CodeMirror
          value={query}
          height="100%"
          extensions={extensions}
          onChange={(value) => onQueryChange(value)}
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

      {/* Mobile Quick-Insert SQL Bar */}
      <div
        aria-label="Quick SQL keywords"
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-[#27272A] bg-[#111114] px-3 py-2 lg:hidden"
      >
        {MOBILE_SQL_KEYS.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => handleInsert(item.insert)}
            className="min-h-[36px] shrink-0 rounded-md border border-[#3F3F46] bg-[#18181B] px-2.5 font-mono text-[11px] font-medium text-[#FAF7F2] active:border-[#D95D24]"
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D6] bg-[#FDFBF7] px-3 py-2.5 sm:px-4">
        <span className="text-[11px] text-[#57534E]">
          Queries are evaluated server-side only inside an isolated sandbox.
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={onRun}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-4 py-1.5 text-xs font-semibold text-[#18181B] transition-colors hover:border-[#18181B] disabled:opacity-50"
          >
            {busyAction === 'run' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Run</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={onSubmit}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C] disabled:opacity-50"
          >
            {busyAction === 'submit' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Submit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
