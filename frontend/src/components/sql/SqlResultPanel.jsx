import { AlertCircle, Clock, Loader2, Terminal } from 'lucide-react';
import {
  SQL_UNAVAILABLE_MESSAGE,
  formatSqlCell,
  getSqlVerdictMeta,
} from '../../utils/sqlPracticeUtils';

/**
 * Displays SQL execution status and future typed tabular results.
 * Completely separate from the SQL editor; never fabricates query output or XP.
 */
export default function SqlResultPanel({ resultState }) {
  const state = resultState || { status: 'empty' };

  return (
    <section
      aria-label="SQL execution results"
      className="flex min-h-[180px] flex-col overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white"
    >
      <div className="flex items-center justify-between border-b border-[#E6E0D6] bg-[#FDFBF7] px-4 py-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
            Query Results
          </h2>
        </div>
        {state.verdict && (
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${getSqlVerdictMeta(state.verdict).badgeClass}`}
          >
            {getSqlVerdictMeta(state.verdict).label}
          </span>
        )}
      </div>

      <div className="flex-1 p-4">
        {state.status === 'loading' && (
          <div className="flex items-center gap-2 text-xs text-[#57534E]">
            <Loader2 className="h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
            <span>Sending request to server...</span>
          </div>
        )}

        {state.status === 'unavailable' && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
          >
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">Execution Unavailable</p>
              <p className="leading-relaxed">{SQL_UNAVAILABLE_MESSAGE}</p>
            </div>
          </div>
        )}

        {state.status === 'error' && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">{state.message || 'Could not process SQL request.'}</p>
          </div>
        )}

        {state.status === 'result' && Array.isArray(state.columns) && (
          <div className="space-y-2.5">
            {state.executionTimeMs != null && (
              <p className="font-mono text-[10px] text-[#57534E]">
                {Array.isArray(state.rows) ? state.rows.length : 0} row(s) · {state.executionTimeMs} ms
                {state.truncated ? ' · truncated' : ''}
              </p>
            )}
            <div className="overflow-x-auto rounded-lg border border-[#E6E0D6]">
              <table className="w-full min-w-[280px] border-collapse text-left text-xs">
                <thead className="bg-[#FAF7F2]">
                  <tr className="border-b border-[#E6E0D6] font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
                    {state.columns.map((col, idx) => (
                      <th key={`${col}-${idx}`} className="whitespace-nowrap px-3 py-2">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E0D6] font-mono text-[11px]">
                  {(state.rows || []).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {state.columns.map((_, cIdx) => {
                        const cell = formatSqlCell(row[cIdx]);
                        return (
                          <td key={cIdx} className="whitespace-nowrap px-3 py-2 text-[#18181B]">
                            {cell.isNull ? (
                              <span className="rounded bg-[#EFEAE2] px-1.5 py-0.5 text-[10px] font-semibold text-[#57534E]">
                                NULL
                              </span>
                            ) : cell.isEmptyString ? (
                              <span className="italic text-[#A1A1AA]">(empty)</span>
                            ) : (
                              cell.text
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(!state.status || state.status === 'empty') && (
          <div className="flex h-full min-h-[110px] flex-col items-center justify-center text-center text-xs text-[#57534E]">
            <Terminal className="mb-2 h-5 w-5 text-[#A1A1AA]" aria-hidden="true" />
            <p className="font-medium text-[#18181B]">No query results yet</p>
            <p className="mt-1 max-w-sm text-[11px]">
              Write your SQL query above and click Run or Submit to check server execution status.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
