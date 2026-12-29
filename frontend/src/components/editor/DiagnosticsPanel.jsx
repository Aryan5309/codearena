import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

const TYPE_LABELS = {
  syntax: 'Syntax',
  compilation: 'Compilation',
  warning: 'Warning',
  style: 'Style',
  runtime: 'Runtime',
};

function SeverityIcon({ severity }) {
  if (severity === 'error') {
    return <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />;
  }
  if (severity === 'warning') {
    return <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />;
  }
  return <Info className="h-3.5 w-3.5 shrink-0 text-sky-700" aria-hidden="true" />;
}

/**
 * VS Code-style Problems / Diagnostics panel designed for CodeArena's warm-ivory palette.
 * Accessible, keyboard-navigable, mobile-friendly, and transparent about parser scope
 * vs. unavailable backend code execution.
 */
export default function DiagnosticsPanel({
  diagnosticsState,
  onSelectDiagnostic,
  gateState = null,
  defaultExpanded = false,
  compact = false,
}) {
  const [userExpanded, setUserExpanded] = useState(defaultExpanded);
  const {
    status = 'idle',
    diagnostics = [],
    errorCount = 0,
    warningCount = 0,
    infoCount = 0,
    engineLabel = '',
    scopeNote = '',
    semantic = false,
    truncated = false,
    notice = null,
  } = diagnosticsState || {};

  const isPending = status === 'pending';
  const totalIssues = errorCount + warningCount + infoCount;
  // Auto-open when blocking errors appear so students never miss why Run/Submit is gated.
  const isOpen = userExpanded || errorCount > 0;

  return (
    <div
      className="flex shrink-0 flex-col border-t border-[#E6E0D6] bg-[#FDFBF7]"
      aria-label="Code problems and diagnostics"
    >
      {/* Slim Header Bar */}
      <button
        type="button"
        onClick={() => setUserExpanded((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex min-h-[34px] w-full flex-wrap items-center justify-between gap-2 px-3 py-1 text-left transition-colors hover:bg-[#FAF7F2] sm:px-3.5"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] font-semibold text-[#18181B]">
            Problems
          </span>

          <span
            className={[
              'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums',
              errorCount > 0
                ? 'bg-rose-100 text-rose-800'
                : 'bg-[#F3EFE8] text-[#57534E]',
            ].join(' ')}
          >
            <AlertCircle className="h-3 w-3" aria-hidden="true" />
            <span>{errorCount}</span>
          </span>

          <span
            className={[
              'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums',
              warningCount > 0
                ? 'bg-amber-100 text-amber-800'
                : 'bg-[#F3EFE8] text-[#57534E]',
            ].join(' ')}
          >
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            <span>{warningCount}</span>
          </span>

          {isPending ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-[#D95D24]">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span>Checking...</span>
            </span>
          ) : errorCount === 0 && warningCount === 0 && infoCount === 0 ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span>No issues</span>
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {engineLabel && (
            <span
              className="hidden items-center gap-1 rounded border border-[#E6E0D6] bg-white px-2 py-0.5 font-mono text-[10px] text-[#57534E] sm:inline-flex"
              title={scopeNote}
            >
              <ShieldCheck className="h-3 w-3 text-[#D95D24]" aria-hidden="true" />
              <span>{engineLabel}</span>
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 text-[#57534E] transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </div>
      </button>

      {/* Expandable Diagnostics List */}
      {isOpen && (
        <div
          className={[
            'overflow-y-auto border-t border-[#E6E0D6] bg-white',
            compact ? 'max-h-[150px]' : 'max-h-[180px]',
          ].join(' ')}
        >
          {/* Engine Scope / Honest Execution Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3EFE8] bg-[#FAF7F2] px-3 py-1.5 text-[10px] text-[#57534E] sm:px-3.5">
            <span className="min-w-0">
              {engineLabel ? <strong>{engineLabel}:</strong> : null}{' '}
              {semantic
                ? 'Syntax & type compilation checks active (zero execution).'
                : (scopeNote || 'Static parser diagnostics active (zero execution).')}
            </span>
            {gateState && !isPending && errorCount === 0 && gateState.executionUnavailable && (
              <span className="shrink-0 font-mono font-medium text-amber-800">
                Checks passed · Live execution disabled
              </span>
            )}
          </div>

          {notice && (
            <div className="border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] text-amber-900 sm:px-3.5">
              {notice}
            </div>
          )}

          {totalIssues === 0 ? (
            <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-[#57534E]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>
                {isPending
                  ? 'Analyzing your code...'
                  : 'No syntax or validation issues found in the current buffer.'}
              </span>
            </div>
          ) : (
            <ul role="list" className="divide-y divide-[#F3EFE8]">
              {diagnostics.map((item) => {
                const typeLabel = TYPE_LABELS[item.errorType] || 'Issue';
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectDiagnostic?.(item)}
                      className="flex w-full items-start gap-2.5 px-3 py-2 text-left text-xs transition-colors hover:bg-[#FAF7F2] focus:bg-[#FFF4EE] focus:outline-none sm:px-3.5"
                    >
                      <span className="mt-0.5">
                        <SeverityIcon severity={item.severity} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span
                            className={[
                              'font-mono text-[10px] font-semibold uppercase',
                              item.severity === 'error'
                                ? 'text-rose-800'
                                : item.severity === 'warning'
                                  ? 'text-amber-800'
                                  : 'text-sky-800',
                            ].join(' ')}
                          >
                            {item.severity}
                          </span>
                          <span className="rounded bg-[#F3EFE8] px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase text-[#57534E]">
                            {typeLabel}
                          </span>
                          <span className="font-mono text-[10px] tabular-nums text-[#57534E]">
                            Ln {item.line}, Col {item.column}
                          </span>
                        </div>
                        <p className="mt-0.5 break-words font-sans text-xs leading-snug text-[#18181B]">
                          {item.message}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {truncated && (
            <p className="border-t border-[#F3EFE8] bg-[#FAF7F2] px-3.5 py-1.5 font-mono text-[10px] text-[#57534E]">
              Showing first {diagnostics.length} diagnostics. Fix earlier errors to reveal additional issues.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
