import { useMemo, useRef, useState } from 'react';
import { CheckSquare, Code2, Eye, FileCode2, ShieldCheck, Square } from 'lucide-react';
import {
  buildSafePreviewDoc,
  extractChecklistItems,
  loadChecklistState,
  saveChecklistState,
} from '../../utils/editorConfig';
import CodeEditor from './CodeEditor';
import DiagnosticsPanel from './DiagnosticsPanel';
import EditorToolbar from './EditorToolbar';
import StarterCodeGuide from './StarterCodeGuide';
import { useCodeDiagnostics } from '../../hooks/useCodeDiagnostics';

/**
 * Dedicated workspace for HTML and CSS practical exercises.
 * Provides genuine HTML/CSS syntax highlighting, paired reference HTML (for CSS exercises),
 * a locked sandboxed live preview (<iframe sandbox="" /> — zero scripts, zero same-origin),
 * and a persisted self-review acceptance checklist.
 * Never displays fake stdin/stdout Run/Submit judge buttons.
 */
export default function PracticalFrontendWorkspace({
  problem,
  config,
  code,
  onCodeChange,
  onSave,
  onReset,
  onClear,
  isDirty,
  lastSavedAt,
  prefs,
  onPrefsChange,
  isExpanded,
  onToggleExpand,
  onOpenWalkthrough,
}) {
  const editorRef = useRef(null);
  const [rightTab, setRightTab] = useState('preview'); // 'preview' | 'html-ref' | 'checklist'
  const [checklistState, setChecklistState] = useState(() => loadChecklistState(problem?.slug));

  const isCss = config?.language === 'css';
  const activeLanguage = config?.language || 'html';
  const frontendDiagnostics = useCodeDiagnostics({
    language: activeLanguage,
    sourceCode: code,
    fileName: config?.fileName || null,
    enabled: Boolean(config),
  });
  const referencePreviewHtml = config?.previewHtml || '';
  const checklistItems = useMemo(() => extractChecklistItems(problem), [problem]);
  const completedCount = checklistItems.filter((_, idx) => Boolean(checklistState[idx])).length;

  const previewDoc = useMemo(
    () =>
      buildSafePreviewDoc({
        language: activeLanguage,
        code,
        previewHtml: referencePreviewHtml,
      }),
    [activeLanguage, referencePreviewHtml, code],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      return true;
    } catch {
      return false;
    }
  };

  const toggleChecklistItem = (idx) => {
    const next = { ...checklistState, [idx]: !checklistState[idx] };
    setChecklistState(next);
    saveChecklistState(problem?.slug, next);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white">
      <EditorToolbar
        language={config.language}
        acceptedLanguages={[config.language]}
        showLanguageSelector={false}
        fileName={config.fileName}
        prefs={prefs}
        onPrefsChange={onPrefsChange}
        isDirty={isDirty}
        lastSavedAt={lastSavedAt}
        onSave={onSave}
        onCopy={handleCopy}
        onSelectAll={() => editorRef.current?.selectAll()}
        onClear={onClear}
        onReset={onReset}
        isExpanded={isExpanded}
        onToggleExpand={onToggleExpand}
        onOpenWalkthrough={onOpenWalkthrough}
      />

      <StarterCodeGuide config={config} subjectSlug={problem?.subjectSlug} />

      {/* Split Editor + Safe Preview / Checklist */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-[#E6E0D6] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Source Editor */}
        <div className="flex min-h-[220px] flex-col overflow-hidden lg:min-h-[280px]">
          <div className="flex items-center justify-between border-b border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1.5 text-[11px] text-[#57534E]">
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#18181B]">
              <Code2 className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
              <span>{config.fileName}</span>
            </span>
            <span className="font-mono text-[10px]">{isCss ? 'CSS3' : 'HTML5'}</span>
          </div>
          <CodeEditor
            ref={editorRef}
            value={code}
            onChange={onCodeChange}
            cmMode={config.cmMode}
            fontSize={prefs.fontSize}
            wordWrap={prefs.wordWrap}
            lineNumbers={prefs.lineNumbers}
            theme={prefs.theme}
            minHeight="240px"
            ariaLabel={`${config.languageLabel} source editor`}
            mobileQuickKeys={config.mobileQuickKeys}
            onSave={onSave}
            canRun={false}
            diagnostics={frontendDiagnostics.diagnostics}
            engineLabel={frontendDiagnostics.engineLabel}
          />
          <DiagnosticsPanel
            diagnosticsState={frontendDiagnostics}
            compact
            onSelectDiagnostic={(item) => editorRef.current?.goToPosition(item.line, item.column)}
          />
        </div>

        {/* Safe Preview / Reference HTML / Checklist */}
        <div className="flex min-h-[280px] flex-col overflow-hidden bg-[#FAF7F2]">
          <div
            role="tablist"
            aria-label="Preview and checklist tabs"
            className="flex shrink-0 items-center gap-1 border-b border-[#E6E0D6] bg-[#FDFBF7] px-2 pt-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'preview'}
              onClick={() => setRightTab('preview')}
              className={[
                'inline-flex min-h-[34px] items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                rightTab === 'preview'
                  ? 'border border-b-0 border-[#E6E0D6] bg-white text-[#18181B]'
                  : 'text-[#57534E] hover:text-[#18181B]',
              ].join(' ')}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Live Preview</span>
            </button>

            {isCss && config.previewHtml && (
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'html-ref'}
                onClick={() => setRightTab('html-ref')}
                className={[
                  'inline-flex min-h-[34px] items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  rightTab === 'html-ref'
                    ? 'border border-b-0 border-[#E6E0D6] bg-white text-[#18181B]'
                    : 'text-[#57534E] hover:text-[#18181B]',
                ].join(' ')}
              >
                <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reference HTML</span>
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'checklist'}
              onClick={() => setRightTab('checklist')}
              className={[
                'inline-flex min-h-[34px] items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                rightTab === 'checklist'
                  ? 'border border-b-0 border-[#E6E0D6] bg-white text-[#18181B]'
                  : 'text-[#57534E] hover:text-[#18181B]',
              ].join(' ')}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Checklist{checklistItems.length > 0 ? ` (${completedCount}/${checklistItems.length})` : ''}
              </span>
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-auto bg-white">
            {rightTab === 'preview' && (
              <div className="flex h-full min-h-[260px] w-full min-w-0 flex-col overflow-hidden">
                <div className="border-b border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1.5 text-[10px] text-[#57534E]">
                  Sandboxed local preview (scripts &amp; network disabled for safety).
                </div>
                <iframe
                  title={`${problem?.title || 'Exercise'} preview`}
                  sandbox=""
                  srcDoc={previewDoc}
                  className="block h-full min-h-[240px] w-full flex-1 border-0 bg-white"
                />
              </div>
            )}

            {rightTab === 'html-ref' && isCss && (
              <div className="h-full">
                <CodeEditor
                  value={config.previewHtml}
                  cmMode="html"
                  fontSize={prefs.fontSize}
                  wordWrap
                  lineNumbers={prefs.lineNumbers}
                  theme={prefs.theme}
                  readOnly
                  minHeight="240px"
                  ariaLabel="Read-only reference HTML markup"
                />
              </div>
            )}

            {rightTab === 'checklist' && (
              <div className="space-y-3 p-4 text-xs text-[#44403C]">
                <p className="leading-relaxed text-[#57534E]">
                  Self-check your markup or styles before moving on. This exercise is a practical frontend task and is saved locally in your browser rather than sent to the stdin/stdout code judge.
                </p>
                {checklistItems.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#E6E0D6] bg-[#FAF7F2] p-4 text-center text-[#57534E]">
                    Verify your preview against the requirements in the Problem Statement pane.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {checklistItems.map((item, idx) => {
                      const checked = Boolean(checklistState[idx]);
                      return (
                        <li key={idx}>
                          <button
                            type="button"
                            onClick={() => toggleChecklistItem(idx)}
                            aria-pressed={checked}
                            className={[
                              'flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-colors',
                              checked
                                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                                : 'border-[#E6E0D6] bg-[#FDFBF7] text-[#18181B] hover:border-[#D95D24]',
                            ].join(' ')}
                          >
                            {checked ? (
                              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                            ) : (
                              <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#A8A29E]" aria-hidden="true" />
                            )}
                            <span className={checked ? 'line-through opacity-80' : ''}>{item}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Honest Practical Footer */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D6] bg-[#FDFBF7] px-4 py-2.5 text-[11px] text-[#57534E]">
        <span>
          Practical {isCss ? 'CSS' : 'HTML'} exercise — preview &amp; self-review checklist (not submitted to stdin/stdout judge).
        </span>
        <span className="font-mono text-[10px] text-[#57534E]">
          {checklistItems.length > 0 ? `Checklist: ${completedCount}/${checklistItems.length}` : 'Draft saved locally'}
        </span>
      </div>
    </div>
  );
}
