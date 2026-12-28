import { useState } from 'react';
import {
  Check,
  Copy,
  Hash,
  HelpCircle,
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
    <div className="flex flex-nowrap items-center justify-between gap-1.5 border-b border-[#E6E0D6] bg-[#FDFBF7] px-2.5 py-1.5 sm:flex-wrap sm:gap-2 sm:px-4 sm:py-2">
      {/* Left: Language Selector (or fixed pill) + Filename + Save state */}
      <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:flex-wrap sm:gap-2">
        {showLanguageSelector && acceptedLanguages.length > 1 ? (
          <div>
            <label htmlFor="workspace-language" className="sr-only">
              Programming language
            </label>
            <select
              id="workspace-language"
              value={language}
              onChange={(e) => {
                setPendingAction(null);
                onLanguageChange?.(e.target.value);
              }}
              className="min-h-[36px] max-w-[116px] truncate rounded-lg border border-[#E6E0D6] bg-white px-2 py-1 font-mono text-xs font-medium text-[#18181B] transition-colors focus:border-[#D95D24] focus:outline-none sm:min-h-[34px] sm:max-w-none sm:px-2.5"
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
          <span className="inline-flex min-h-[30px] items-center rounded-md border border-[#E6E0D6] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#18181B]">
            {activeConfig?.label || language}
          </span>
        )}

        {fileName && (
          <span className="hidden items-center rounded-md border border-[#E6E0D6] bg-white px-2 py-1 font-mono text-[11px] font-medium text-[#57534E] sm:inline-flex">
            {fileName}
          </span>
        )}

        {savedLabel && (
          <span
            className={[
              'inline-flex items-center gap-1 font-mono text-[10px] font-medium',
              justSaved
                ? 'text-emerald-700'
                : isDirty
                  ? 'text-[#B45309]'
                  : 'text-[#57534E]',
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

      {/* Right: Editor actions + Preferences */}
      <div className="relative min-w-0 flex-1 sm:flex-initial">
      <div className="no-scrollbar flex min-w-0 items-center justify-start gap-1 overflow-x-auto pr-5 sm:flex-wrap sm:justify-end sm:gap-1.5 sm:overflow-visible sm:pr-0">
        {pendingAction ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                if (pendingAction === 'reset') onReset?.();
                if (pendingAction === 'clear') onClear?.();
                setPendingAction(null);
              }}
              className="min-h-[36px] rounded-lg border border-[#D95D24] bg-[#FDF1EA] px-2.5 text-xs font-semibold text-[#C2410C] sm:min-h-[32px]"
            >
              {pendingAction === 'reset' ? 'Confirm Reset' : 'Confirm Clear'}
            </button>
            <button
              type="button"
              onClick={() => setPendingAction(null)}
              className="min-h-[36px] rounded-lg border border-[#E6E0D6] bg-white px-2.5 text-xs text-[#57534E] sm:min-h-[32px]"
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
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-lg border border-[#E6E0D6] bg-white px-2 text-xs text-[#57534E] transition-colors hover:border-[#18181B] hover:text-[#18181B] sm:min-h-[32px] sm:min-w-[32px]"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Save</span>
              </button>
            )}

            {onCopy && (
              <button
                type="button"
                onClick={handleCopyClick}
                title="Copy code"
                aria-label="Copy code"
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-lg border border-[#E6E0D6] bg-white px-2 text-xs text-[#57534E] transition-colors hover:border-[#18181B] hover:text-[#18181B] sm:min-h-[32px] sm:min-w-[32px]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden xl:inline">{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}

            {onSelectAll && (
              <button
                type="button"
                onClick={onSelectAll}
                title="Select all code"
                aria-label="Select all code"
                className="hidden min-h-[32px] min-w-[32px] items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-2 text-xs text-[#57534E] transition-colors hover:border-[#18181B] hover:text-[#18181B] sm:inline-flex"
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
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-2 text-xs text-[#57534E] transition-colors hover:border-rose-400 hover:text-rose-700 sm:min-h-[32px] sm:min-w-[32px]"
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
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-lg border border-[#E6E0D6] bg-white px-2 text-xs font-medium text-[#57534E] transition-colors hover:border-[#18181B] hover:text-[#18181B] sm:min-h-[32px] sm:min-w-[32px]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Reset</span>
              </button>
            )}
          </>
        )}

        {/* Font size presets (desktop row + compact mobile cycle button) */}
        {prefs && onPrefsChange && (
          <>
            <button
              type="button"
              onClick={() => {
                const currentIdx = FONT_SIZE_PRESETS.indexOf(prefs.fontSize);
                const nextSize = FONT_SIZE_PRESETS[(currentIdx + 1) % FONT_SIZE_PRESETS.length];
                onPrefsChange({ ...prefs, fontSize: nextSize });
              }}
              title="Cycle editor font size"
              aria-label={`Cycle editor font size (current ${prefs.fontSize}px)`}
              className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-2 font-mono text-xs font-semibold tabular-nums text-[#57534E] transition-colors hover:border-[#18181B] hover:text-[#18181B] sm:hidden"
            >
              {prefs.fontSize}
            </button>

            <div
              role="group"
              aria-label="Editor font size"
              className="hidden items-center gap-0.5 rounded-lg border border-[#E6E0D6] bg-white p-0.5 sm:inline-flex"
            >
              {FONT_SIZE_PRESETS.map((size) => {
                const active = prefs.fontSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onPrefsChange({ ...prefs, fontSize: size })}
                    aria-pressed={active}
                    className={[
                      'min-h-[26px] rounded px-1.5 font-mono text-[10px] font-medium tabular-nums transition-colors',
                      active
                        ? 'bg-[#18181B] text-white'
                        : 'text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#18181B]',
                    ].join(' ')}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </>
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
                'inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border px-2 transition-colors sm:min-h-[32px] sm:min-w-[32px]',
                prefs.wordWrap
                  ? 'border-[#18181B] bg-[#18181B] text-white'
                  : 'border-[#E6E0D6] bg-white text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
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
                'hidden min-h-[32px] items-center rounded-lg border px-2 transition-colors sm:inline-flex',
                prefs.lineNumbers
                  ? 'border-[#18181B] bg-[#18181B] text-white'
                  : 'border-[#E6E0D6] bg-white text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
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
              className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-2 text-[#57534E] transition-colors hover:border-[#18181B] hover:text-[#18181B] sm:min-h-[32px] sm:min-w-[32px]"
            >
              {prefs.theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </>
        )}

        {onOpenWalkthrough && (
          <button
            type="button"
            onClick={onOpenWalkthrough}
            title="Open beginner editor guide"
            aria-label="Open beginner walkthrough"
            className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-2 text-[#57534E] transition-colors hover:border-[#D95D24] hover:text-[#D95D24] sm:min-h-[32px] sm:min-w-[32px]"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Exit fullscreen editor' : 'Expand editor'}
            aria-pressed={isExpanded}
            className="hidden min-h-[32px] items-center gap-1 rounded-lg border border-[#E6E0D6] bg-white px-2 text-xs font-medium text-[#57534E] transition-colors hover:border-[#D95D24] hover:text-[#D95D24] lg:inline-flex"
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
