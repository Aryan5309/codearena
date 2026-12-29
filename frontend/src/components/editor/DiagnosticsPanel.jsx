import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
} from 'lucide-react';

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
 * Minimal, student-focused Problems panel.
 * Shows only actionable information: error/warning counts, severity, line/column,
 * and concise click-to-jump error descriptions. Zero internal parser/library labels.
 */
export default function DiagnosticsPanel({
  diagnosticsState,
  onSelectDiagnostic,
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
  } = diagnosticsState || {};

  const isPending = status === 'pending';
  const totalIssues = errorCount + warningCount + infoCount;
  // Auto-open when blocking errors appear so students can jump directly to the error.
  const isOpen = userExpanded || errorCount > 0;

  return (
    <div
      className="flex shrink-0 flex-col border-t border-[#E6E0D6] bg-[#FDFBF7]"
      aria-label="Problems"
    >
      {/* Minimal Header Bar */}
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
            aria-label={`${errorCount} ${errorCount === 1 ? 'error' : 'errors'}`}
          >
            <AlertCircle className="h-3 w-3" aria-hidden="true" />
            <span>{errorCount}</span>
          </span>

          {warningCount > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-amber-800"
              aria-label={`${warningCount} ${warningCount === 1 ? 'warning' : 'warnings'}`}
            >
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              <span>{warningCount}</span>
            </span>
          )}

          {isPending ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-[#D95D24]">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span>Checking code...</span>
            </span>
          ) : errorCount === 0 && warningCount === 0 && infoCount === 0 ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span>No syntax errors found.</span>
            </span>
          ) : null}
        </div>

        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#57534E] transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {/* Expandable Problems List */}
      {isOpen && (
        <div
          className={[
            'overflow-y-auto border-t border-[#E6E0D6] bg-white',
            compact ? 'max-h-[128px]' : 'max-h-[150px]',
          ].join(' ')}
        >
          {totalIssues === 0 ? (
            <div className="flex items-center gap-2 px-3.5 py-2.5 text-xs text-[#57534E]">
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#D95D24]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
              )}
              <span>{isPending ? 'Checking code...' : 'No syntax errors found.'}</span>
            </div>
          ) : (
            <ul role="list" className="divide-y divide-[#F3EFE8]">
              {diagnostics.map((item) => (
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
                      <div className="flex flex-wrap items-center gap-x-1.5 font-mono text-[10px]">
                        <span
                          className={[
                            'font-semibold uppercase',
                            item.severity === 'error'
                              ? 'text-rose-800'
                              : item.severity === 'warning'
                                ? 'text-amber-800'
                                : 'text-sky-800',
                          ].join(' ')}
                        >
                          {item.severity}
                        </span>
                        <span className="text-[#A8A29E]" aria-hidden="true">·</span>
                        <span className="tabular-nums text-[#57534E]">
                          Line {item.line}, Column {item.column}
                        </span>
                      </div>
                      <p className="mt-0.5 break-words font-sans text-xs leading-snug text-[#18181B]">
                        {item.message}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
