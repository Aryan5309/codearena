import { useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import CodeEditor from '../editor/CodeEditor';
import DiagnosticsPanel from '../editor/DiagnosticsPanel';
import EditorToolbar from '../editor/EditorToolbar';
import StarterCodeGuide from '../editor/StarterCodeGuide';

/**
 * Problem-aware coding editor pane composing shared EditorToolbar, StarterCodeGuide,
 * centralized CodeMirror 6 CodeEditor, and real-time Problems/Diagnostics panel.
 */
export default function CodeEditorPane({
  config,
  subjectSlug,
  onLanguageChange,
  code,
  onCodeChange,
  onResetCode,
  onClearCode,
  onSaveDraft,
  onRunCode,
  canRun = false,
  diagnosticsState = null,
  gateState = null,
  isDirty = false,
  lastSavedAt = null,
  hasTemplateUpdate = false,
  prefs,
  onPrefsChange,
  isExpanded = false,
  onToggleExpand,
  onOpenWalkthrough,
}) {
  const editorRef = useRef(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const hasGuide =
    (Array.isArray(config?.starterExplanation) && config.starterExplanation.length > 0) ||
    Boolean(config?.entryPoint || config?.requiredClass);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      return true;
    } catch {
      return false;
    }
  };

  if (!config) {
    return (
      <div className="flex min-h-[260px] flex-1 items-center justify-center bg-[#FAF7F2] p-6 text-center text-xs text-[#57534E]">
        No compatible editor template is configured for this problem.
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <EditorToolbar
        language={config.language}
        acceptedLanguages={config.acceptedLanguages}
        showLanguageSelector={config.showLanguageSelector}
        onLanguageChange={onLanguageChange}
        fileName={config.fileName}
        prefs={prefs}
        onPrefsChange={onPrefsChange}
        isDirty={isDirty}
        lastSavedAt={lastSavedAt}
        onSave={onSaveDraft}
        onCopy={handleCopy}
        onSelectAll={() => editorRef.current?.selectAll()}
        onClear={onClearCode}
        onReset={onResetCode}
        isExpanded={isExpanded}
        onToggleExpand={onToggleExpand}
        onOpenWalkthrough={onOpenWalkthrough}
        showCodeLabel
        showFileName={false}
        isGuideOpen={guideOpen}
        onToggleGuide={hasGuide ? () => setGuideOpen((prev) => !prev) : undefined}
      />

      {/* Non-blocking notices for invalid metadata, unsupported language fallback, or updated starter */}
      {(config.isUnsupportedFallback || !config.validation?.valid || hasTemplateUpdate) && (
        <div className="shrink-0 space-y-1 border-b border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 sm:px-4">
          {config.isUnsupportedFallback && (
            <p className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                The requested language is not supported for this problem. Switched to{' '}
                <strong>{config.languageLabel}</strong>.
              </span>
            </p>
          )}
          {!config.validation?.valid &&
            config.validation.issues.map((issue, idx) => (
              <p key={idx} className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Template notice: {issue}</span>
              </p>
            ))}
          {hasTemplateUpdate && (
            <p className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                A newer starter template is available, but your saved draft was kept intact. Use{' '}
                <strong>Reset</strong> only if you want to replace your code.
              </span>
            </p>
          )}
        </div>
      )}

      {guideOpen && <StarterCodeGuide config={config} subjectSlug={subjectSlug} defaultOpen />}

      <div className="flex min-h-[240px] flex-1 flex-col overflow-hidden lg:min-h-[300px]">
        <CodeEditor
          ref={editorRef}
          value={code}
          onChange={onCodeChange}
          cmMode={config.cmMode}
          fontSize={prefs.fontSize}
          wordWrap={prefs.wordWrap}
          lineNumbers={prefs.lineNumbers}
          theme={prefs.theme}
          minHeight="280px"
          ariaLabel={`${config.languageLabel} code editor`}
          mobileQuickKeys={config.mobileQuickKeys}
          onSave={onSaveDraft}
          onRun={onRunCode}
          canRun={canRun}
          diagnostics={diagnosticsState?.diagnostics || []}
          engineLabel={diagnosticsState?.engineLabel || ''}
        />
      </div>

      {diagnosticsState && (
        <DiagnosticsPanel
          diagnosticsState={diagnosticsState}
          gateState={gateState}
          onSelectDiagnostic={(item) => editorRef.current?.goToPosition(item.line, item.column)}
        />
      )}
    </div>
  );
}
