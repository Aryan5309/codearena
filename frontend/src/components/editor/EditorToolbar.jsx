import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Hash,
  HelpCircle,
  Info,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Save,
  Sun,
  TextSelect,
  Trash2,
  WrapText,
} from 'lucide-react';
import { FONT_SIZE_PRESETS, getLanguageConfig } from '../../utils/editorConfig';

/**
 * Shared, responsive toolbar used across coding, OOP, SQL, and HTML/CSS workspaces.
 * Avoids horizontal overflow on narrow mobile screens and requires inline confirmation
 * for destructive actions (Reset / Clear).
 */
export default function EditorToolbar({
  language,
  acceptedLanguages = [],
  showLanguageSelector = false,
  onLanguageChange,
  fileName,
  prefs,
  onPrefsChange,
  isDirty = false,
  lastSavedAt = null,
  onSave,
  onCopy,
  onSelectAll,
  onClear,
  onReset,
  isExpanded = false,
  onToggleExpand,
  onOpenWalkthrough,
  showCodeLabel = false,
  showFileName = true,
  isGuideOpen = false,
  onToggleGuide,
}) {
  const [copied, setCopied] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); // 'reset' | 'clear' | null
  const [justSaved, setJustSaved] = useState(false);

  const activeConfig = getLanguageConfig(language);

  const handleCopyClick = async () => {
    if (!onCopy) return;
    const ok = await onCopy();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  const handleSaveClick = () => {
    if (!onSave) return;
    const ok = onSave();
    if (ok) {
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1400);
    }
  };

  const savedLabel = justSaved
    ? 'Saved locally'
    : isDirty
      ? 'Unsaved edits'
      : lastSavedAt
        ? 'Draft saved'
        : null;

  return (
    <div className="flex flex-nowrap items-center justify-between gap-1.5 border-b border-[#E6E0D6] bg-[#FDFBF7] px-2.5 py-1 sm:gap-2 sm:px-3.5 sm:py-1.5">
      {/* Left: Code label + Language Selector (or fixed pill) + Filename + Save state */}
      <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
        {showCodeLabel && (
          <span className="hidden items-center gap-1.5 pr-1 font-mono text-[11px] font-semibold text-[#18181B] sm:inline-flex">
            <Code2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            <span>Code</span>
          </span>
        )}
        {showCodeLabel && (
          <span aria-hidden="true" className="hidden h-3.5 w-px bg-[#E6E0D6] sm:inline-block" />
        )}
        {showLanguageSelector && acceptedLanguages.length > 1 ? (
          <div>
            <label htmlFor="workspace-language" className="sr-only">
              Programming language
            </label>
            <select
              id="workspace-language"
              value={language}
              title={fileName ? `File: ${fileName}` : undefined}
              onChange={(e) => {
                setPendingAction(null);
                onLanguageChange?.(e.target.value);
              }}
              className="min-h-[36px] max-w-[124px] cursor-pointer truncate rounded-md border border-transparent bg-transparent px-2 py-1 font-mono text-xs font-medium text-[#18181B] transition-colors hover:bg-[#FAF7F2] focus:border-[#D95D24] focus:bg-white focus:outline-none sm:min-h-[30px] sm:max-w-none"
            >
              {acceptedLanguages.map((langId) => {
                const meta = getLanguageConfig(langId);
                return (
                  <option key={langId} value={langId}>
                    {meta ? meta.label : langId}
                  </option>
                );
              })}
            </select>
          </div>
        ) : (
          <span
            title={fileName ? `File: ${fileName}` : undefined}
            className="inline-flex min-h-[28px] items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold text-[#18181B]"
          >
            {activeConfig?.label || language}
          </span>
        )}

        {showFileName && fileName && (
          <span className="hidden items-center rounded-md border border-[#E6E0D6] bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#57534E] sm:inline-flex">
            {fileName}
          </span>
        )}

        {savedLabel && (
          <span
            className={[
              'hidden items-center gap-1 font-mono text-[10px] font-medium md:inline-flex',
              justSaved
                ? 'text-emerald-700'
                : isDirty
                  ? 'text-[#B45309]'
                  : 'text-[#78716C]',
            ].join(' ')}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                justSaved
                  ? 'bg-emerald-500'
                  : isDirty
                    ? 'bg-amber-500'
                    : 'bg-[#A8A29E]'
              }`}
            />
            <span>{savedLabel}</span>
          </span>
        )}
      </div>

      {/* Right: Editor actions + Preferences (calm, borderless LeetCode-style icons) */}
      <div className="relative min-w-0 flex-1 sm:flex-initial">
      <div className="no-scrollbar flex min-w-0 items-center justify-start gap-0.5 overflow-x-auto pr-5 sm:justify-end sm:gap-1 sm:overflow-visible sm:pr-0">
        {pendingAction ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                if (pendingAction === 'reset') onReset?.();
                if (pendingAction === 'clear') onClear?.();
                setPendingAction(null);
              }}
              className="min-h-[36px] rounded-md border border-[#D95D24] bg-[#FDF1EA] px-2.5 text-xs font-semibold text-[#C2410C] sm:min-h-[28px]"
            >
              {pendingAction === 'reset' ? 'Confirm Reset' : 'Confirm Clear'}
            </button>
            <button
              type="button"
              onClick={() => setPendingAction(null)}
              className="min-h-[36px] rounded-md border border-[#E6E0D6] bg-white px-2.5 text-xs text-[#57534E] sm:min-h-[28px]"
            >
              Cancel
            </button>
          </div>
        ) : (
          <>
            {onSave && (
              <button
                type="button"
                onClick={handleSaveClick}
                title="Save draft locally (Ctrl+S)"
                aria-label="Save draft locally"
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#FAF7F2] hover:text-[#18181B] sm:min-h-[28px] sm:min-w-[28px]"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {onCopy && (
              <button
                type="button"
                onClick={handleCopyClick}
                title={copied ? 'Copied!' : 'Copy code'}
                aria-label="Copy code"
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#FAF7F2] hover:text-[#18181B] sm:min-h-[28px] sm:min-w-[28px]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}

            {onSelectAll && (
              <button
                type="button"
                onClick={onSelectAll}
                title="Select all code"
                aria-label="Select all code"
                className="hidden min-h-[28px] min-w-[28px] items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#FAF7F2] hover:text-[#18181B] sm:inline-flex"
              >
                <TextSelect className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {onClear && (
              <button
                type="button"
                onClick={() => setPendingAction('clear')}
                title="Clear editor"
                aria-label="Clear code"
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-rose-50 hover:text-rose-700 sm:min-h-[28px] sm:min-w-[28px]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {onReset && (
              <button
                type="button"
                onClick={() => setPendingAction('reset')}
                title="Reset to starter template"
                aria-label="Reset starter code"
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#FAF7F2] hover:text-[#18181B] sm:min-h-[28px] sm:min-w-[28px]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </>
        )}

        {/* Font size presets */}
        {prefs && onPrefsChange && (
          <button
            type="button"
            onClick={() => {
              const currentIdx = FONT_SIZE_PRESETS.indexOf(prefs.fontSize);
              const nextSize = FONT_SIZE_PRESETS[(currentIdx + 1) % FONT_SIZE_PRESETS.length];
              onPrefsChange({ ...prefs, fontSize: nextSize });
            }}
            title={`Font size: ${prefs.fontSize}px (click to cycle)`}
            aria-label={`Cycle editor font size (current ${prefs.fontSize}px)`}
            className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md px-1.5 font-mono text-[11px] font-medium tabular-nums text-[#57534E] transition-colors hover:bg-[#FAF7F2] hover:text-[#18181B] sm:min-h-[28px] sm:min-w-[32px]"
          >
            {prefs.fontSize}
          </button>
        )}

        {/* Toggle buttons: Wrap, Line Numbers, Theme */}
        {prefs && onPrefsChange && (
          <>
            <button
              type="button"
              onClick={() => onPrefsChange({ ...prefs, wordWrap: !prefs.wordWrap })}
              aria-pressed={prefs.wordWrap}
              title={prefs.wordWrap ? 'Disable word wrap' : 'Enable word wrap'}
              aria-label="Toggle word wrap"
              className={[
                'inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md transition-colors sm:min-h-[28px] sm:min-w-[28px]',
                prefs.wordWrap
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#18181B]',
              ].join(' ')}
            >
              <WrapText className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onPrefsChange({ ...prefs, lineNumbers: !prefs.lineNumbers })}
              aria-pressed={prefs.lineNumbers}
              title={prefs.lineNumbers ? 'Hide line numbers' : 'Show line numbers'}
              aria-label="Toggle line numbers"
              className={[
                'hidden min-h-[28px] min-w-[28px] items-center justify-center rounded-md transition-colors sm:inline-flex',
                prefs.lineNumbers
                  ? 'bg-[#FAF7F2] text-[#18181B]'
                  : 'text-[#78716C] hover:bg-[#FAF7F2] hover:text-[#18181B]',
              ].join(' ')}
            >
              <Hash className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                onPrefsChange({
                  ...prefs,
                  theme: prefs.theme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-pressed={prefs.theme === 'dark'}
              title={prefs.theme === 'dark' ? 'Switch to light editor theme' : 'Switch to dark editor theme'}
              aria-label="Toggle editor theme"
              className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#FAF7F2] hover:text-[#18181B] sm:min-h-[28px] sm:min-w-[28px]"
            >
              {prefs.theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </>
        )}

        {onToggleGuide && (
          <button
            type="button"
            onClick={onToggleGuide}
            aria-pressed={isGuideOpen}
            title="Understand the starter code"
            aria-label="Understand the starter code"
            className={[
              'inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md transition-colors sm:min-h-[28px] sm:min-w-[28px]',
              isGuideOpen
                ? 'bg-[#FFF4EE] text-[#D95D24]'
                : 'text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#D95D24]',
            ].join(' ')}
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        {onOpenWalkthrough && (
          <button
            type="button"
            onClick={onOpenWalkthrough}
            title="Open beginner editor guide"
            aria-label="Open beginner walkthrough"
            className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#FAF7F2] hover:text-[#D95D24] sm:min-h-[28px] sm:min-w-[28px]"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            title={isExpanded ? 'Exit fullscreen editor' : 'Expand editor'}
            aria-label={isExpanded ? 'Exit fullscreen editor' : 'Expand editor'}
            aria-pressed={isExpanded}
            className="hidden min-h-[28px] min-w-[28px] items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#FAF7F2] hover:text-[#D95D24] lg:inline-flex"
          >
            {isExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 bottom-0 w-6 bg-gradient-to-l from-[#FDFBF7] to-transparent sm:hidden"
      />
      </div>
    </div>
  );
}
