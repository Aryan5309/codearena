import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, Lock, Play, RefreshCw, Send } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import {
  fetchProblemDetail,
  fetchProblemSubmissions,
  runProblemCode,
  submitProblemSolution,
} from '../services/submissionService';
import {
  getStarterCode,
  getVerdictDisplay,
  selectActiveExecutionOutcome,
} from '../utils/workspaceUtils';
import ProblemStatementPane from '../components/workspace/ProblemStatementPane';
import CodeEditorPane from '../components/workspace/CodeEditorPane';
import OutputConsolePane from '../components/workspace/OutputConsolePane';

const MOBILE_TABS = [
  { id: 'problem', label: 'Problem' },
  { id: 'code', label: 'Code' },
  { id: 'output', label: 'Output' },
];

export default function ProblemWorkspacePage() {
  const { slug = '' } = useParams();
  const location = useLocation();
  const { user, isAuthenticated, isLoading: authLoading, refreshUser } = useAuth();

  const [problem, setProblem] = useState(null);
  const [loadedSlug, setLoadedSlug] = useState('');
  const [retryingProblem, setRetryingProblem] = useState(false);
  const [problemError, setProblemError] = useState(null);

  const [language, setLanguage] = useState('java');
  // Persist source code per `${slug}:${language}` so mobile tab & language switches preserve edits
  const [codeStore, setCodeStore] = useState({});

  const [mobileTab, setMobileTab] = useState('problem');
  const [consoleTab, setConsoleTab] = useState('verdict');
  const [executionMode, setExecutionMode] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [executionError, setExecutionError] = useState(null);

  const [submissions, setSubmissions] = useState([]);
  const [historySlug, setHistorySlug] = useState('');
  const [retryingHistory, setRetryingHistory] = useState(false);
  const [historyError, setHistoryError] = useState(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;

    fetchProblemDetail(slug)
      .then((data) => {
        if (!active) return;
        setProblem(data);
        setProblemError(null);
        setRunResult(null);
        setSubmitResult(null);
        setExecutionError(null);
        setExecutionMode(null);
        setLoadedSlug(slug);
      })
      .catch((error) => {
        if (!active) return;
        setProblem(null);
        setProblemError(error.details || { title: 'Error', message: error.message, status: error.status ?? null });
        setLoadedSlug(slug);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const problemLoaded = loadedSlug === slug && problem != null && !problemError;

  useEffect(() => {
    if (!slug || !isAuthenticated || !problemLoaded) return;
    let active = true;

    fetchProblemSubmissions(slug)
      .then((data) => {
        if (!active) return;
        setSubmissions(data);
        setHistoryError(null);
        setHistorySlug(slug);
      })
      .catch((error) => {
        if (!active) return;
        setSubmissions([]);
        setHistoryError(error.details || { message: error.message });
        setHistorySlug(slug);
      });

    return () => {
      active = false;
    };
  }, [slug, isAuthenticated, problemLoaded]);

  const handleRetryProblem = async () => {
    if (!slug) return;
    setRetryingProblem(true);
    setProblemError(null);
    try {
      const data = await fetchProblemDetail(slug);
      setProblem(data);
      setLoadedSlug(slug);
    } catch (error) {
      setProblem(null);
      setProblemError(error.details || { title: 'Error', message: error.message, status: error.status ?? null });
      setLoadedSlug(slug);
    } finally {
      setRetryingProblem(false);
    }
  };

  const loadHistory = useCallback(async () => {
    if (!slug || !isAuthenticated) return;
    setRetryingHistory(true);
    setHistoryError(null);
    try {
      const data = await fetchProblemSubmissions(slug);
      setSubmissions(data);
      setHistorySlug(slug);
    } catch (error) {
      setHistoryError(error.details || { message: error.message });
      setHistorySlug(slug);
    } finally {
      setRetryingHistory(false);
    }
  }, [slug, isAuthenticated]);

  const codeKey = `${slug}:${language}`;
  const currentCode = codeStore[codeKey] ?? getStarterCode(language);

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    const nextKey = `${slug}:${nextLang}`;
    setCodeStore((prev) => {
      if (prev[nextKey] !== undefined) return prev;
      return { ...prev, [nextKey]: getStarterCode(nextLang) };
    });
  };

  const handleCodeChange = (nextCode) => {
    setCodeStore((prev) => ({
      ...prev,
      [codeKey]: nextCode,
    }));
  };

  const handleResetCode = () => {
    setCodeStore((prev) => ({
      ...prev,
      [codeKey]: getStarterCode(language),
    }));
  };

  const requireSignedInForAction = () => {
    if (isAuthenticated) return true;
    setExecutionError({
      kind: 'unauthorized',
      status: 401,
      title: 'Authentication Required',
      message: 'Please sign in before running code or submitting a solution.',
    });
    setMobileTab('output');
    return false;
  };

  const handleRunCode = async () => {
    if (!requireSignedInForAction()) return;

    setIsExecuting(true);
    setExecutionMode('run');
    setRunResult(null);
    setExecutionError(null);
    setConsoleTab('verdict');
    setMobileTab('output');

    try {
      const response = await runProblemCode(slug, {
        language,
        sourceCode: currentCode,
      });
      setRunResult(response);
    } catch (error) {
      setRunResult(null);
      setExecutionError(
        error.details || {
          kind: 'server_error',
          status: error.status ?? null,
          title: 'Run Code Failed',
          message: error.message,
        },
      );
      setConsoleTab('verdict');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleSubmitSolution = async () => {
    if (!requireSignedInForAction()) return;

    setIsExecuting(true);
    setExecutionMode('submit');
    setSubmitResult(null);
    setExecutionError(null);
    setConsoleTab('verdict');
    setMobileTab('output');

    try {
      const response = await submitProblemSolution(slug, {
        language,
        sourceCode: currentCode,
      });
      setSubmitResult(response);
      await Promise.all([loadHistory(), refreshUser()]);
    } catch (error) {
      setSubmitResult(null);
      setExecutionError(
        error.details || {
          kind: 'server_error',
          status: error.status ?? null,
          title: 'Submission Failed',
          message: error.message,
        },
      );
    } finally {
      setIsExecuting(false);
    }
  };

  const loadingProblem = retryingProblem || loadedSlug !== slug;
  const historyLoading =
    isAuthenticated && problemLoaded && (retryingHistory || historySlug !== slug);

  if (loadingProblem) {
    return (
      <div className="flex min-h-[calc(100vh-4.25rem)] items-center justify-center bg-[#FAF7F2] px-4">
        <div className="flex items-center gap-2.5 border border-[#D9D5CB] bg-white px-5 py-4 font-mono text-xs text-[#20283D]">
          <Loader2 className="h-4 w-4 animate-spin text-[#4059C7]" aria-hidden="true" />
          <span>Loading problem /{slug}...</span>
        </div>
      </div>
    );
  }

  if (problemError || !problem) {
    const isNotFound = problemError?.status === 404;
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div
          role="alert"
          className="border border-[#FECACA] bg-white p-6 text-sm text-[#20283D]"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            <div className="space-y-4">
              <div>
                <h1 className="font-serif text-xl font-semibold text-[#B91C1C]">
                  {isNotFound ? 'Problem Not Found' : problemError?.title || 'Unable to Load Problem'}
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-[#20283D]/75">
                  {problemError?.message || `No published problem found for "/${slug}".`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {!isNotFound && (
                  <button
                    type="button"
                    onClick={handleRetryProblem}
                    className="inline-flex min-h-[40px] items-center gap-2 border border-[#D9D5CB] bg-[#FAF7F2] px-4 py-2 text-xs font-semibold text-[#20283D] hover:border-[#4059C7] hover:text-[#4059C7]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                <Link
                  to="/home"
                  className="inline-flex min-h-[40px] items-center border border-[#4059C7] bg-[#4059C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#20283D]"
                >
                  Back to Subject Catalogue
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const backPath = problem.subjectSlug
    ? `/subjects/${encodeURIComponent(problem.subjectSlug)}`
    : '/home';
  const activeOutcome = selectActiveExecutionOutcome({
    executionMode,
    runResult,
    submitResult,
    executionError,
    isExecuting,
  });
  const hasExpandedConsole =
    consoleTab === 'history' ||
    Boolean(activeOutcome) ||
    Boolean(executionError) ||
    isExecuting;
  const lastVerdictRaw = activeOutcome
    ? activeOutcome.type === 'submit'
      ? activeOutcome.data.verdict
      : activeOutcome.data.overallVerdict
    : null;
  const lastTimeMs = activeOutcome ? activeOutcome.data.executionTimeMs : null;

  return (
    <div className="flex min-h-[calc(100vh-4.35rem)] flex-col bg-[#FAF7F2] text-[#18181B] lg:h-[calc(100vh-4.35rem)] lg:overflow-hidden">
      {/* 1. Workspace Top Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D6] bg-white px-3 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to={backPath}
            aria-label={`Back to ${problem.subjectName || 'Subject'} problems`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{problem.subjectName || 'Problems'}</span>
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-[#18181B] sm:text-base">
                {problem.title}
              </span>
              <span className="hidden shrink-0 rounded border border-[#F3D8C8] bg-[#FDF1EA] px-2 py-0.5 font-mono text-[11px] font-medium text-[#C2410C] sm:inline-flex">
                {problem.difficulty} · {problem.xpReward} XP
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAuthenticated && user ? (
            <span className="inline-flex items-center rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1 font-mono text-xs font-semibold text-[#18181B]">
              XP: {typeof user.totalXp === 'number' ? user.totalXp : 0}
            </span>
          ) : (
            !authLoading && (
              <Link
                to="/auth"
                state={{ from: location.pathname }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#4059C7] bg-[#4059C7] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#20283D]"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Sign In to Solve</span>
              </Link>
            )
          )}
        </div>
      </div>

      {/* Mobile & Tablet Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label="Workspace panels"
        className="grid shrink-0 grid-cols-3 border-b border-[#E6E0D6] bg-white p-1.5 lg:hidden"
      >
        {MOBILE_TABS.map((tab) => {
          const isSelected = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setMobileTab(tab.id)}
              className={[
                'min-h-[40px] rounded text-xs font-semibold transition-colors',
                isSelected
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#57534E] hover:text-[#18181B]',
              ].join(' ')}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {/* Left Pane: Problem Statement */}
        <section
          aria-label="Problem statement"
          className={[
            'min-h-0 border-[#E6E0D6] bg-white lg:h-full lg:w-[46%] lg:overflow-y-auto lg:border-r',
            mobileTab === 'problem' ? 'block flex-1 overflow-y-auto' : 'hidden lg:block',
          ].join(' ')}
        >
          <ProblemStatementPane problem={problem} />
        </section>

        {/* Right Pane: Code Editor + Output Console */}
        <section
          aria-label="Code editor and output"
          className={[
            'min-h-0 flex-1 flex-col lg:flex lg:h-full lg:w-[54%] lg:overflow-hidden',
            mobileTab === 'code' || mobileTab === 'output' ? 'flex' : 'hidden lg:flex',
          ].join(' ')}
        >
          {/* Code Editor stays mounted at all times */}
          <div
            className={[
              'min-h-0 flex-1 flex-col overflow-hidden',
              mobileTab === 'code' ? 'flex' : 'hidden lg:flex',
            ].join(' ')}
          >
            <CodeEditorPane
              language={language}
              code={currentCode}
              onLanguageChange={handleLanguageChange}
              onCodeChange={handleCodeChange}
              onResetCode={handleResetCode}
            />
          </div>

          {/* Output Console */}
          <div
            className={[
              'min-h-0 flex-col overflow-hidden',
              mobileTab === 'output'
                ? 'flex flex-1'
                : hasExpandedConsole
                  ? 'hidden lg:flex lg:h-[210px] lg:shrink-0 xl:h-[230px]'
                  : 'hidden lg:flex lg:h-[112px] lg:shrink-0',
            ].join(' ')}
          >
            <OutputConsolePane
              activeConsoleTab={consoleTab}
              onConsoleTabChange={setConsoleTab}
              executionMode={executionMode}
              isExecuting={isExecuting}
              runResult={runResult}
              submitResult={submitResult}
              executionError={executionError}
              isAuthenticated={isAuthenticated}
              submissions={submissions}
              historyLoading={historyLoading}
              historyError={historyError}
              onRefreshHistory={loadHistory}
            />
          </div>

          {/* Sticky Bottom Action Bar */}
          <div className="sticky bottom-0 z-20 flex shrink-0 items-center justify-between gap-3 border-t border-[#E6E0D6] bg-white px-3 py-2.5 sm:px-4">
            <span className="hidden font-mono text-[11px] text-[#57534E] sm:inline">
              {!isAuthenticated
                ? 'Sign in required to run or submit'
                : lastVerdictRaw
                  ? `Last result: ${getVerdictDisplay(lastVerdictRaw).label}${lastTimeMs != null ? ` (${lastTimeMs} ms)` : ''}`
                  : 'Ready to evaluate against backend'}
            </span>

            <div className="flex w-full items-center justify-end gap-2.5 sm:w-auto">
              <button
                type="button"
                onClick={handleRunCode}
                disabled={isExecuting || authLoading}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-semibold text-[#18181B] transition-colors hover:border-[#18181B] disabled:opacity-60 sm:flex-initial"
              >
                {isExecuting && executionMode === 'run' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Run Code</span>
              </button>

              <button
                type="button"
                onClick={handleSubmitSolution}
                disabled={isExecuting || authLoading}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md bg-[#D95D24] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C] disabled:opacity-60 sm:flex-initial"
              >
                {isExecuting && executionMode === 'submit' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Submit Solution</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
