import { useMemo, useRef } from 'react';
import { Loader2, Play, Send } from 'lucide-react';
import { getLanguageConfig } from '../../utils/editorConfig';
import CodeEditor from '../editor/CodeEditor';
import DiagnosticsPanel from '../editor/DiagnosticsPanel';
import EditorToolbar from '../editor/EditorToolbar';
import StarterCodeGuide from '../editor/StarterCodeGuide';

/**
 * Shared SQL editor pane reusing centralized CodeEditor, EditorToolbar, and StarterCodeGuide
 * with genuine MySQL 8.0 highlighting and honest capability-aware Run/Submit buttons.
 */
export default function SqlEditorPane({
  query,
  onQueryChange,
  onResetQuery,
  onClearQuery,
  onSaveDraft,
  onRun,
  onSubmit,
  busyAction = null,
  executionEnabled = false,
  diagnosticsState = null,
  gateState = null,
  isDirty = false,
  lastSavedAt = null,
  prefs,
  onPrefsChange,
  onOpenWalkthrough,
}) {
  const editorRef = useRef(null);
  const sqlConfig = useMemo(() => {
    const base = getLanguageConfig('sql');
    return {
      language: 'sql',
      languageLabel: base.label,
      fileName: base.fileName,
      cmMode: 'sql',
      problemType: 'SQL_QUERY',
      entryPoint: base.entryPoint,
      templateSource: 'subject',
      starterExplanation: base.starterExplanation,
      mobileQuickKeys: base.mobileQuickKeys,
      canRun: executionEnabled,
    };
  }, [executionEnabled]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(query);
      return true;
    } catch {
      return false;
    }
  };

  const isBusy = Boolean(busyAction);
  const canRun = gateState ? gateState.canRun : executionEnabled && !isBusy;
  const canSubmit = gateState ? gateState.canSubmit : executionEnabled && !isBusy;
  const runTitle = gateState?.runBlockReason || 'Run query against sample tables (Ctrl+Enter)';
  const submitTitle = gateState?.submitBlockReason || 'Submit query for full evaluation';

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white">
      <EditorToolbar
        language="sql"
        acceptedLanguages={['sql']}
        showLanguageSelector={false}
        fileName={sqlConfig.fileName}
        prefs={prefs}
        onPrefsChange={onPrefsChange}
        isDirty={isDirty}
        lastSavedAt={lastSavedAt}
        onSave={onSaveDraft}
        onCopy={handleCopy}
        onSelectAll={() => editorRef.current?.selectAll()}
        onClear={onClearQuery}
        onReset={onResetQuery}
        onOpenWalkthrough={onOpenWalkthrough}
      />

      <StarterCodeGuide config={sqlConfig} subjectSlug="dbms" />

      <div className="flex min-h-[200px] flex-1 flex-col overflow-hidden lg:min-h-[240px]">
        <CodeEditor
          ref={editorRef}
          value={query}
          onChange={onQueryChange}
          cmMode="sql"
          fontSize={prefs?.fontSize ?? 14}
          wordWrap={Boolean(prefs?.wordWrap)}
          lineNumbers={prefs?.lineNumbers !== false}
          theme={prefs?.theme || 'dark'}
          minHeight="220px"
          ariaLabel="MySQL 8.0 query editor"
          mobileQuickKeys={sqlConfig.mobileQuickKeys}
          onSave={onSaveDraft}
          onRun={onRun}
          canRun={canRun}
          diagnostics={diagnosticsState?.diagnostics || []}
          engineLabel={diagnosticsState?.engineLabel || ''}
        />
      </div>

      {diagnosticsState && (
        <DiagnosticsPanel
          diagnosticsState={diagnosticsState}
          gateState={gateState}
          compact
          onSelectDiagnostic={(item) => editorRef.current?.goToPosition(item.line, item.column)}
        />
      )}

      {/* Honest Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D6] bg-[#FDFBF7] px-3 py-2.5 sm:px-4">
        <span className="text-[11px] text-[#57534E]">
          {gateState?.validationBlocked
            ? gateState.runBlockReason
            : executionEnabled
              ? 'Queries execute server-side inside an isolated SQL sandbox.'
              : 'SQL execution is disabled in this environment — drafts save locally.'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canRun}
            title={runTitle}
            onClick={onRun}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-4 py-1.5 text-xs font-semibold text-[#18181B] transition-colors hover:border-[#18181B] disabled:cursor-not-allowed disabled:opacity-50"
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
            disabled={!canSubmit}
            title={submitTitle}
            onClick={onSubmit}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-50"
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
