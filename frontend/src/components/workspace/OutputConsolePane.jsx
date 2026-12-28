import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lock,
  ServerCrash,
  XCircle,
} from 'lucide-react';
import {
  extractSampleCases,
  getVerdictDisplay,
  selectActiveExecutionOutcome,
} from '../../utils/workspaceUtils';
import LoadingLines from '../ui/LoadingLines';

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

function getVerdictBannerStyle(verdict) {
  switch (verdict) {
    case 'ACCEPTED':
      return 'border-[#A7F3D0] bg-[#ECFDF5]';
    case 'WRONG_ANSWER':
    case 'RUNTIME_ERROR':
      return 'border-[#FECACA] bg-[#FEF2F2]';
    case 'COMPILATION_ERROR':
      return 'border-[#FDE68A] bg-[#FFFBEB]';
    default:
      return 'border-[#E6E0D6] bg-white';
  }
}

function ErrorNotice({ error, authRedirectTo, onRetryPoll }) {
  if (!error) return null;

  const isUnavailable = error.kind === 'service_unavailable';
  const isAuth = error.kind === 'unauthorized';
  const canRetryPoll = Boolean(error.canRetryPoll && onRetryPoll);

  const containerStyle = isUnavailable
    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
    : isAuth
      ? 'border-[#E6E0D6] bg-[#FAF7F2] text-[#18181B]'
      : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]';

  const Icon = isUnavailable ? ServerCrash : isAuth ? Lock : AlertTriangle;

  return (
    <div role="alert" className={`rounded-xl border p-3.5 text-xs ${containerStyle}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-2">
          <div>
            <p className="font-semibold">{error.title}</p>
            <p className="mt-1 leading-relaxed opacity-90">{error.message}</p>
          </div>
          {isAuth && (
            <Link
              to="/auth"
              state={{ from: authRedirectTo }}
              className="inline-flex min-h-[36px] items-center rounded-lg bg-[#D95D24] px-3.5 py-1.5 text-[11px] font-medium text-white transition-colors duration-200 hover:bg-[#C2410C]"
            >
              Sign In to Continue
            </Link>
          )}
          {canRetryPoll && (
            <button
              type="button"
              onClick={onRetryPoll}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-current/25 bg-white px-3.5 py-1.5 text-[11px] font-semibold transition-colors duration-200 hover:bg-[#FAF7F2]"
            >
              Retry Checking Status
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OutputConsolePane({
  problem,
  isOpen,
  onToggleOpen,
  executionMode,
  isExecuting,
  activeJob = null,
  runResult,
  submitResult,
  executionError,
  onRetryPoll = null,
  forceExpanded = false,
  runSupported = false,
  submitSupported = false,
}) {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const [selectedCaseIndex, setSelectedCaseIndex] = useState(0);

  const activeOutcome = selectActiveExecutionOutcome({
    executionMode,
    runResult,
    submitResult,
    executionError,
    isExecuting,
  });

  const baseCases = extractSampleCases(problem);
  const runSampleResults =
    activeOutcome?.type === 'run' && Array.isArray(activeOutcome.data.sampleResults)
      ? activeOutcome.data.sampleResults
      : [];

  const casesToShow =
    runSampleResults.length > 0
      ? runSampleResults.map((sample, idx) => ({
          id: sample.testCaseId ?? sample.orderIndex ?? idx,
          label: `Case ${sample.orderIndex ?? idx + 1}`,
          inputData: sample.inputData ?? baseCases[idx]?.inputData ?? '',
          expectedOutput: sample.expectedOutput ?? baseCases[idx]?.expectedOutput ?? '',
          actualOutput: sample.actualOutput,
          verdict: sample.verdict,
          stderr: sample.stderr,
        }))
      : baseCases.map((sample, idx) => ({
          id: sample.id ?? idx,
          label: sample.label,
          inputData: sample.inputData,
          expectedOutput: sample.expectedOutput,
          actualOutput: null,
          verdict: null,
          stderr: null,
        }));

  const safeCaseIndex =
    casesToShow.length > 0 ? Math.min(selectedCaseIndex, casesToShow.length - 1) : 0;
  const currentCase = casesToShow[safeCaseIndex] || null;

  const activeVerdict = activeOutcome
    ? activeOutcome.type === 'submit'
      ? activeOutcome.data.verdict
      : activeOutcome.data.overallVerdict
    : null;

  const isDrawerOpen = forceExpanded || isOpen;

  return (
    <div className="flex flex-col border-t border-[#E6E0D6] bg-[#FDFBF7]">
      {/* Drawer Header Bar */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isDrawerOpen}
        className="flex min-h-[42px] w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors hover:bg-[#FAF7F2]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#57534E] transition-transform duration-200 ${isDrawerOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
          <span className="font-mono text-xs font-semibold text-[#18181B]">
            Console • Test Cases
          </span>
          {casesToShow.length > 0 && (
            <span className="hidden rounded border border-[#E6E0D6] bg-white px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#57534E] sm:inline-flex">
              {casesToShow.length} {casesToShow.length === 1 ? 'case' : 'cases'}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] tabular-nums">
          {activeJob ? (
            <span className="font-medium text-[#D95D24]">
              {activeJob.status === 'RUNNING'
                ? 'Judging...'
                : activeJob.queuePosition
                  ? `Queued (#${activeJob.queuePosition})`
                  : 'Queued...'}
            </span>
          ) : isExecuting ? (
            <span className="font-medium text-[#D95D24]">
              {executionMode === 'submit' ? 'Judging...' : 'Running...'}
            </span>
          ) : executionError ? (
            <span className="font-medium text-[#B91C1C]">{executionError.title}</span>
          ) : activeOutcome && activeVerdict ? (
            <span className="font-medium text-[#18181B]">
              {getVerdictDisplay(activeVerdict).label}
              {activeOutcome.data.executionTimeMs != null
                ? ` · ${activeOutcome.data.executionTimeMs} ms`
                : ''}
            </span>
          ) : (
            <span className="text-[#57534E]">Ready</span>
          )}
        </div>
      </button>

      {/* Collapsible Animated Drawer Body */}
      <AnimatePresence initial={false}>
        {isDrawerOpen && (
          <motion.div
            key="console-body"
            initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: 'easeOut' }}
            className="overflow-hidden border-t border-[#E6E0D6] bg-white"
          >
            <div className="max-h-[260px] space-y-3 overflow-y-auto p-3.5 sm:p-4 lg:max-h-[240px]">
              {executionError && (
                <ErrorNotice
                  error={executionError}
                  authRedirectTo={location.pathname}
                  onRetryPoll={onRetryPoll}
                />
              )}

              {(isExecuting || activeJob) && (
                <div className="space-y-1 py-2">
                  <LoadingLines
                    text={
                      activeJob?.status === 'QUEUED'
                        ? 'Queued'
                        : executionMode === 'submit' || activeJob?.status === 'RUNNING'
                          ? 'Judging'
                          : 'Running'
                    }
                    subtext={
                      activeJob?.status === 'QUEUED'
                        ? activeJob.queuePosition
                          ? `Queued in arena (position #${activeJob.queuePosition})...`
                          : 'Waiting for an execution slot...'
                        : activeJob?.status === 'RUNNING'
                          ? `Evaluating test cases (attempt ${activeJob.attemptCount || 1}/${activeJob.maxAttempts || 3})...`
                          : executionMode === 'submit'
                            ? 'Evaluating test cases...'
                            : 'Running sample cases...'
                    }
                  />
                  {activeJob?.errorMessage && (
                    <p className="text-center font-mono text-[11px] text-[#57534E]">
                      {activeJob.errorMessage}
                    </p>
                  )}
                </div>
              )}

              {/* Submission / Run Verdict Banner */}
              {activeOutcome && activeVerdict && (
                <div
                  className={`space-y-3 rounded-xl border p-3.5 ${getVerdictBannerStyle(activeVerdict)}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <VerdictBadge verdict={activeVerdict} />
                      <span className="font-mono text-[11px] uppercase text-[#57534E]">
                        {activeOutcome.type === 'submit' ? 'Full Submit' : 'Sample Run'} ·{' '}
                        {activeOutcome.data.language}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 font-mono text-xs font-medium tabular-nums text-[#57534E]">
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
                      <p className="font-mono text-xs font-medium tabular-nums text-[#B91C1C]">
                        Failed on Test Case #{activeOutcome.data.failedTestCaseOrder}
                      </p>
                    )}

                  {activeOutcome.data.compileError && (
                    <div className="rounded-lg border border-[#FDE68A] bg-white p-2.5">
                      <p className="font-mono text-[11px] font-semibold text-[#B45309]">
                        Compiler Output
                      </p>
                      <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-xs text-[#78350F]">
                        {activeOutcome.data.compileError}
                      </pre>
                    </div>
                  )}

                  {activeOutcome.type === 'submit' && activeOutcome.data.runtimeError && (
                    <div className="rounded-lg border border-[#FECDD3] bg-white p-2.5">
                      <p className="font-mono text-[11px] font-semibold text-[#BE123C]">
                        Runtime Output
                      </p>
                      <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-xs text-[#9F1239]">
                        {activeOutcome.data.runtimeError}
                      </pre>
                    </div>
                  )}

                  {activeOutcome.type === 'submit' && activeVerdict === 'ACCEPTED' && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-white px-3 py-1.5 font-mono text-xs font-medium tabular-nums text-[#047857]">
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

              {/* Sample Test Case Tabs */}
              {!isExecuting && casesToShow.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Sample test case tabs">
                    {casesToShow.map((sample, idx) => {
                      const active = idx === safeCaseIndex;
                      return (
                        <button
                          key={sample.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedCaseIndex(idx)}
                          className={[
                            'inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-3 py-1 font-mono text-[11px] font-medium transition-colors',
                            active
                              ? 'border-[#18181B] bg-[#18181B] text-white'
                              : 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
                          ].join(' ')}
                        >
                          {sample.verdict && (
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                sample.verdict === 'ACCEPTED' ? 'bg-emerald-400' : 'bg-rose-400'
                              }`}
                            />
                          )}
                          <span>{sample.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {currentCase && (
                    <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E6E0D6] bg-[#FDFBF7] p-3 font-mono text-[12px] sm:grid-cols-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                          Input
                        </p>
                        <pre className="mt-1 overflow-x-auto rounded-lg border border-[#E6E0D6] bg-white p-2 text-[#18181B]">
                          {currentCase.inputData}
                        </pre>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                          Expected Output
                        </p>
                        <pre className="mt-1 overflow-x-auto rounded-lg border border-[#E6E0D6] bg-white p-2 text-[#18181B]">
                          {currentCase.expectedOutput}
                        </pre>
                      </div>

                      {currentCase.actualOutput != null && (
                        <div className="sm:col-span-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                              Actual Output
                            </p>
                            {currentCase.verdict && <VerdictBadge verdict={currentCase.verdict} />}
                          </div>
                          <pre className="mt-1 overflow-x-auto rounded-lg border border-[#E6E0D6] bg-white p-2 text-[#18181B]">
                            {currentCase.actualOutput}
                          </pre>
                        </div>
                      )}

                      {currentCase.stderr && (
                        <div className="sm:col-span-2">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#BE123C]">
                            Error Output
                          </p>
                          <pre className="mt-1 overflow-x-auto rounded-lg border border-[#FECDD3] bg-white p-2 text-[#9F1239]">
                            {currentCase.stderr}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {!isExecuting && !activeOutcome && !executionError && casesToShow.length === 0 && (
                <p className="py-1 font-mono text-xs text-[#57534E]">
                  {runSupported || submitSupported
                    ? 'Click Run Code to test with sample cases, or Submit Solution when you are ready.'
                    : 'Live code execution is currently disabled in this environment. You can still write and save drafts locally.'}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
