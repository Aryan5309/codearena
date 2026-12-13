import { Link, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  RefreshCw,
  ServerCrash,
  XCircle,
} from 'lucide-react';
import {
  getVerdictDisplay,
  selectActiveExecutionOutcome,
} from '../../utils/workspaceUtils';

function VerdictBadge({ verdict }) {
  const meta = getVerdictDisplay(verdict);
  const Icon =
    verdict === 'ACCEPTED'
      ? CheckCircle2
      : verdict === 'TIME_LIMIT_EXCEEDED'
        ? Clock
        : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

function ErrorNotice({ error, authRedirectTo }) {
  if (!error) return null;

  const isUnavailable = error.kind === 'service_unavailable';
  const isAuth = error.kind === 'unauthorized';

  const containerStyle = isUnavailable
    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
    : isAuth
      ? 'border-[#D9D5CB] bg-[#FAF7F2] text-[#20283D]'
      : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]';

  const Icon = isUnavailable ? ServerCrash : isAuth ? Lock : AlertTriangle;

  return (
    <div role="alert" className={`rounded-md border p-3 text-xs ${containerStyle}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-2">
          <div>
            <p className="font-semibold">
              {error.title}
              {error.status ? ` (HTTP ${error.status})` : ''}
            </p>
            <p className="mt-1 leading-relaxed opacity-90">{error.message}</p>
          </div>
          {isAuth && (
            <Link
              to="/auth"
              state={{ from: authRedirectTo }}
              className="inline-flex min-h-[34px] items-center bg-[#4059C7] px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#20283D]"
            >
              Sign In to Continue
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function formatTimestamp(isoString) {
  if (!isoString) return '--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function OutputConsolePane({
  activeConsoleTab,
  onConsoleTabChange,
  executionMode,
  isExecuting,
  runResult,
  submitResult,
  executionError,
  isAuthenticated,
  submissions,
  historyLoading,
  historyError,
  onRefreshHistory,
}) {
  const location = useLocation();

  const activeOutcome = selectActiveExecutionOutcome({
    executionMode,
    runResult,
    submitResult,
    executionError,
    isExecuting,
  });

  return (
    <div className="flex h-full min-h-0 flex-col border-t border-[#E6E0D6] bg-white">
      {/* Console Tab Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1.5 sm:px-4">
        <div role="tablist" aria-label="Console output tabs" className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            role="tab"
            aria-selected={activeConsoleTab === 'verdict'}
            onClick={() => onConsoleTabChange('verdict')}
            className={[
              'min-h-[32px] rounded px-3 py-1 text-xs font-semibold transition-colors',
              activeConsoleTab === 'verdict'
                ? 'border border-[#E6E0D6] bg-white text-[#18181B]'
                : 'text-[#57534E] hover:text-[#18181B]',
            ].join(' ')}
          >
            Output
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeConsoleTab === 'history'}
            onClick={() => onConsoleTabChange('history')}
            className={[
              'min-h-[32px] rounded px-3 py-1 text-xs font-semibold transition-colors',
              activeConsoleTab === 'history'
                ? 'border border-[#E6E0D6] bg-white text-[#18181B]'
                : 'text-[#57534E] hover:text-[#18181B]',
            ].join(' ')}
          >
            Submissions{isAuthenticated && submissions.length > 0 ? ` (${submissions.length})` : ''}
          </button>
        </div>

        {isExecuting && (
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#D95D24]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>
              {executionMode === 'submit'
                ? 'Submitting solution...'
                : 'Running sample cases...'}
            </span>
          </span>
        )}
      </div>

      {/* Console Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-3.5">
        {activeConsoleTab === 'verdict' && (
          <div className="space-y-3">
            {executionError && (
              <ErrorNotice error={executionError} authRedirectTo={location.pathname} />
            )}

            {!activeOutcome && !executionError && (
              <p className="py-2 font-mono text-xs text-[#57534E]">
                Ready to evaluate against backend. Click Run Code or Submit Solution to view execution results.
              </p>
            )}

            {activeOutcome && (
              <div className="space-y-3 rounded-md border border-[#E6E0D6] bg-[#FDFBF7] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <VerdictBadge
                      verdict={
                        activeOutcome.type === 'submit'
                          ? activeOutcome.data.verdict
                          : activeOutcome.data.overallVerdict
                      }
                    />
                    <span className="font-mono text-[11px] uppercase text-[#57534E]">
                      {activeOutcome.type === 'submit' ? 'Full Submit' : 'Sample Run'} ·{' '}
                      {activeOutcome.data.language}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 font-mono text-xs text-[#57534E]">
                    <span>
                      Cases: {activeOutcome.data.passedCount}/{activeOutcome.data.totalCount}
                    </span>
                    {activeOutcome.data.executionTimeMs != null && (
                      <span>{activeOutcome.data.executionTimeMs} ms</span>
                    )}
                    {activeOutcome.data.memoryUsedKb != null && (
                      <span>{activeOutcome.data.memoryUsedKb} KB</span>
                    )}
                  </div>
                </div>

                {activeOutcome.type === 'submit' &&
                  activeOutcome.data.failedTestCaseOrder != null && (
                    <p className="font-mono text-xs text-[#B91C1C]">
                      Failed on Test Case #{activeOutcome.data.failedTestCaseOrder}
                    </p>
                  )}

                {activeOutcome.data.compileError && (
                  <div className="rounded border border-[#FDE68A] bg-[#FFFBEB] p-2.5">
                    <p className="font-mono text-[11px] font-semibold text-[#B45309]">
                      Compiler Output
                    </p>
                    <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-xs text-[#78350F]">
                      {activeOutcome.data.compileError}
                    </pre>
                  </div>
                )}

                {activeOutcome.type === 'submit' && activeOutcome.data.runtimeError && (
                  <div className="rounded border border-[#FECDD3] bg-[#FFF1F2] p-2.5">
                    <p className="font-mono text-[11px] font-semibold text-[#BE123C]">
                      Runtime Output
                    </p>
                    <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-xs text-[#9F1239]">
                      {activeOutcome.data.runtimeError}
                    </pre>
                  </div>
                )}

                {activeOutcome.type === 'run' &&
                  Array.isArray(activeOutcome.data.sampleResults) &&
                  activeOutcome.data.sampleResults.length > 0 && (
                    <div className="space-y-2">
                      {activeOutcome.data.sampleResults.map((sample) => (
                        <div
                          key={sample.testCaseId ?? sample.orderIndex}
                          className="rounded border border-[#E6E0D6] bg-white p-2.5 font-mono text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#18181B]">
                              Case {sample.orderIndex}
                            </span>
                            <VerdictBadge verdict={sample.verdict} />
                          </div>
                          {sample.actualOutput != null && (
                            <div className="mt-1.5">
                              <span className="text-[#57534E]">Actual Output:</span>
                              <pre className="mt-0.5 overflow-x-auto rounded border border-[#E6E0D6] bg-[#FAF7F2] p-2 text-[#18181B]">
                                {sample.actualOutput}
                              </pre>
                            </div>
                          )}
                          {sample.stderr && (
                            <div className="mt-1.5">
                              <span className="text-[#BE123C]">Stderr:</span>
                              <pre className="mt-0.5 overflow-x-auto rounded border border-[#FECDD3] bg-[#FFF1F2] p-2 text-[#9F1239]">
                                {sample.stderr}
                              </pre>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                {activeOutcome.type === 'submit' &&
                  activeOutcome.data.verdict === 'ACCEPTED' && (
                    <div className="inline-flex items-center gap-1.5 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 font-mono text-xs font-semibold text-[#047857]">
                      <Award className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {activeOutcome.data.xpAwarded > 0
                          ? `+${activeOutcome.data.xpAwarded} XP awarded`
                          : 'Accepted (Previously solved — 0 additional XP)'}
                      </span>
                    </div>
                  )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Submission History */}
        {activeConsoleTab === 'history' && (
          <div>
            {!isAuthenticated ? (
              <div className="flex flex-col items-center justify-center gap-2.5 py-3 text-center">
                <p className="text-xs text-[#57534E]">
                  Sign in to view your past submissions for this problem.
                </p>
                <Link
                  to="/auth"
                  state={{ from: location.pathname }}
                  className="inline-flex min-h-[34px] items-center bg-[#4059C7] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#20283D]"
                >
                  Sign In
                </Link>
              </div>
            ) : historyLoading ? (
              <div className="flex items-center justify-center gap-2 py-4 font-mono text-xs text-[#57534E]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Loading submission history...</span>
              </div>
            ) : historyError ? (
              <div className="space-y-2 rounded border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                <p>{historyError.message}</p>
                <button
                  type="button"
                  onClick={onRefreshHistory}
                  className="inline-flex min-h-[32px] items-center gap-1.5 border border-[#FECACA] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#991B1B]"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            ) : submissions.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#57534E]">
                No submissions recorded for this problem yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E0D6] font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                      <th className="py-2 pr-3">Verdict</th>
                      <th className="px-2 py-2">Lang</th>
                      <th className="px-2 py-2">Time</th>
                      <th className="px-2 py-2">XP</th>
                      <th className="py-2 pl-2 text-right">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D6]">
                    {submissions.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2 pr-3">
                          <VerdictBadge verdict={item.verdict} />
                        </td>
                        <td className="px-2 py-2 font-mono text-[11px] text-[#18181B]">
                          {item.language}
                        </td>
                        <td className="px-2 py-2 font-mono text-[11px] text-[#57534E]">
                          {item.executionTimeMs != null ? `${item.executionTimeMs} ms` : '--'}
                        </td>
                        <td className="px-2 py-2 font-mono text-[11px] font-medium text-[#047857]">
                          {item.xpAwarded > 0 ? `+${item.xpAwarded}` : '0'}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono text-[11px] text-[#57534E]">
                          {formatTimestamp(item.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
