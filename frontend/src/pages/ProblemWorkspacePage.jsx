import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Send,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import LoadingLines from '../components/ui/LoadingLines';
import {
  fetchActiveSubmissionJobs,
  fetchProblemDetail,
  fetchProblemSubmissions,
  fetchSubmissionJob,
  runProblemCode,
  submitProblemSolution,
} from '../services/submissionService';
import {
  createJobPoller,
  isQueuedOrRunningJob,
  normalizeCompletedJobToResult,
  resolveIdempotencyKey,
} from '../utils/submissionQueueUtils';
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

const LEFT_PANE_TABS = [
  { id: 'description', label: 'Description' },
  { id: 'submissions', label: 'My Submissions' },
];

function getDifficultyBadgeClass(difficulty) {
  switch (difficulty) {
    case 'EASY':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'MEDIUM':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'HARD':
      return 'border-rose-200 bg-rose-50 text-rose-800';
    default:
      return 'border-[#E6E0D6] bg-[#FAF7F2] text-[#18181B]';
  }
}

function formatDifficultyLabel(difficulty) {
  if (!difficulty) return 'Practice';
  return difficulty.charAt(0) + difficulty.slice(1).toLowerCase();
}

function formatSubmissionTimestamp(isoString) {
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

function SubmissionVerdictPill({ verdict }) {
  const meta = getVerdictDisplay(verdict);
  const Icon =
    verdict === 'ACCEPTED'
      ? CheckCircle2
      : verdict === 'TIME_LIMIT_EXCEEDED'
        ? Clock
        : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export default function ProblemWorkspacePage() {
  const { slug = '' } = useParams();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const { user, isAuthenticated, isLoading: authLoading, refreshUser } = useAuth();

  const [problem, setProblem] = useState(null);
  const [loadedSlug, setLoadedSlug] = useState('');
  const [retryingProblem, setRetryingProblem] = useState(false);
  const [problemError, setProblemError] = useState(null);

  const [language, setLanguage] = useState('java');
  // Persist source code per `${slug}:${language}` so mobile tab & language switches preserve edits
  const [codeStore, setCodeStore] = useState({});

  const [leftTab, setLeftTab] = useState('description');
  const [mobileTab, setMobileTab] = useState('problem');
  const [isEditorExpanded, setIsEditorExpanded] = useState(false);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);

  const [executionMode, setExecutionMode] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeJob, setActiveJob] = useState(null);
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [executionError, setExecutionError] = useState(null);
  const pollerRef = useRef(null);
  const completedJobIdsRef = useRef(new Set());
  const pendingSubmitRef = useRef(null);
  const retryPollJobRef = useRef(null);
  const activeSlugRef = useRef(slug);

  useEffect(() => {
    activeSlugRef.current = slug;
  }, [slug]);

  const stopPolling = useCallback(() => {
    if (pollerRef.current) {
      pollerRef.current.stop();
      pollerRef.current = null;
    }
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  const [submissions, setSubmissions] = useState([]);
  const [historySlug, setHistorySlug] = useState('');
  const [retryingHistory, setRetryingHistory] = useState(false);
  const [historyError, setHistoryError] = useState(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    const targetSlug = slug;

    // Immediately cancel previous problem's external polling & refs on navigation.
    // React state resets happen asynchronously in the fetch callbacks (no sync setState in effect),
    // while `loadingProblem` (`loadedSlug !== slug`) hides the prior workspace during transition.
    activeSlugRef.current = targetSlug;
    stopPolling();
    pendingSubmitRef.current = null;
    retryPollJobRef.current = null;

    fetchProblemDetail(targetSlug)
      .then((data) => {
        if (!active || activeSlugRef.current !== targetSlug) return;
        setProblem(data);
        setProblemError(null);
        setActiveJob(null);
        setIsExecuting(false);
        setRunResult(null);
        setSubmitResult(null);
        setExecutionError(null);
        setExecutionMode(null);
        setIsConsoleOpen(false);
        setLoadedSlug(targetSlug);
      })
      .catch((error) => {
        if (!active || activeSlugRef.current !== targetSlug) return;
        setProblem(null);
        setActiveJob(null);
        setIsExecuting(false);
        setRunResult(null);
        setSubmitResult(null);
        setExecutionError(null);
        setExecutionMode(null);
        setIsConsoleOpen(false);
        setProblemError(
          error.details || { title: 'Error', message: error.message, status: error.status ?? null },
        );
        setLoadedSlug(targetSlug);
      });

    return () => {
      active = false;
    };
  }, [slug, stopPolling]);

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
      setProblemError(
        error.details || { title: 'Error', message: error.message, status: error.status ?? null },
      );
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
      title: 'Sign In Required',
      message: 'Please sign in to your account before running code or submitting a solution.',
    });
    setIsConsoleOpen(true);
    setMobileTab('output');
    return false;
  };

  const ensureCodeNotEmpty = (mode) => {
    if (currentCode.trim().length > 0) return true;
    setExecutionMode(mode);
    setExecutionError({
      kind: 'validation_error',
      status: 400,
      title: mode === 'submit' ? 'No Code to Submit' : 'No Code to Run',
      message: 'Your code editor is empty. Write your solution before testing your code.',
    });
    setIsConsoleOpen(true);
    setMobileTab('output');
    return false;
  };

  const handleRunCode = async () => {
    if (!requireSignedInForAction()) return;
    if (!ensureCodeNotEmpty('run')) return;

    const targetSlug = slug;
    setIsExecuting(true);
    setExecutionMode('run');
    setRunResult(null);
    setExecutionError(null);
    setIsConsoleOpen(true);
    setMobileTab('output');

    try {
      const response = await runProblemCode(targetSlug, {
        language,
        sourceCode: currentCode,
      });
      if (activeSlugRef.current !== targetSlug) return;
      setRunResult(response);
    } catch (error) {
      if (activeSlugRef.current !== targetSlug) return;
      setRunResult(null);
      setExecutionError(
        error.details || {
          kind: 'server_error',
          status: error.status ?? null,
          title: 'Could Not Run Code',
          message: error.message,
        },
      );
    } finally {
      if (activeSlugRef.current === targetSlug) {
        setIsExecuting(false);
      }
    }
  };

  const startJobPolling = useCallback(
    (initialJob, { immediate = false } = {}) => {
      if (!slug || !initialJob?.jobId) return;
      const targetSlug = slug;
      stopPolling();
      retryPollJobRef.current = { slug: targetSlug, job: initialJob };
      setActiveJob(initialJob);
      setExecutionMode('submit');
      setExecutionError(null);
      setSubmitResult(null);
      setIsConsoleOpen(true);
      setMobileTab('output');

      const poller = createJobPoller({
        slug: targetSlug,
        jobId: initialJob.jobId,
        fetchJob: fetchSubmissionJob,
        onUpdate: (job) => {
          if (activeSlugRef.current !== targetSlug) return;
          retryPollJobRef.current = { slug: targetSlug, job };
          setActiveJob(job);
        },
        onComplete: async (job) => {
          if (activeSlugRef.current !== targetSlug) return;
          setActiveJob(null);
          pendingSubmitRef.current = null;
          retryPollJobRef.current = null;
          const normalized = normalizeCompletedJobToResult(job);
          setSubmitResult(normalized);
          // Refresh history & XP strictly once per completed jobId
          if (!completedJobIdsRef.current.has(job.jobId)) {
            completedJobIdsRef.current.add(job.jobId);
            await Promise.all([loadHistory(), refreshUser()]);
          }
        },
        onUnavailable: (job) => {
          if (activeSlugRef.current !== targetSlug) return;
          setActiveJob(null);
          pendingSubmitRef.current = null;
          retryPollJobRef.current = null;
          setExecutionError({
            kind: 'service_unavailable',
            status: 503,
            title: 'Code Runner Unavailable',
            message:
              job.errorMessage ||
              'Code execution could not be completed right now. Please try again shortly.',
          });
        },
        onError: (error) => {
          if (activeSlugRef.current !== targetSlug) return;
          setActiveJob(null);
          setExecutionError({
            ...(error.details || {
              kind: 'server_error',
              status: error.status ?? null,
              title: 'Could Not Check Submission Status',
              message: error.message,
            }),
            canRetryPoll: true,
          });
        },
        onTimeout: () => {
          if (activeSlugRef.current !== targetSlug) return;
          setActiveJob(null);
          setExecutionError({
            kind: 'timeout',
            status: null,
            title: 'Submission Still Processing',
            message:
              'Checking your submission took longer than expected. Click "Retry Checking Status" to keep waiting, or check the Submissions tab shortly.',
            canRetryPoll: true,
          });
        },
      });

      pollerRef.current = poller;
      poller.start({ immediate });
    },
    [slug, stopPolling, loadHistory, refreshUser],
  );

  const handleRetryPoll = useCallback(() => {
    const saved = retryPollJobRef.current;
    if (!saved || saved.slug !== slug || !saved.job?.jobId) return;
    startJobPolling(saved.job, { immediate: true });
  }, [slug, startJobPolling]);

  // Recover any active QUEUED/RUNNING job for this problem after page refresh.
  useEffect(() => {
    if (!slug || !isAuthenticated || !problemLoaded) return undefined;
    const targetSlug = slug;
    const controller = new AbortController();
    fetchActiveSubmissionJobs(targetSlug, { signal: controller.signal })
      .then((jobs) => {
        if (
          controller.signal.aborted ||
          activeSlugRef.current !== targetSlug ||
          jobs.length === 0
        ) {
          return;
        }
        const firstActive = jobs.find((j) => isQueuedOrRunningJob(j));
        if (firstActive) {
          startJobPolling(firstActive);
        }
      })
      .catch(() => {
        // Non-blocking recovery check
      });
    return () => controller.abort();
  }, [slug, isAuthenticated, problemLoaded, startJobPolling]);

  const handleSubmitSolution = async () => {
    if (isExecuting || activeJob) return;
    if (!requireSignedInForAction()) return;
    if (!ensureCodeNotEmpty('submit')) return;

    const targetSlug = slug;
    const resolvedKey = resolveIdempotencyKey(pendingSubmitRef.current, {
      problemSlug: targetSlug,
      language,
      sourceCode: currentCode,
    });
    pendingSubmitRef.current = resolvedKey;

    stopPolling();
    setIsExecuting(true);
    setExecutionMode('submit');
    setSubmitResult(null);
    setExecutionError(null);
    setIsConsoleOpen(true);
    setMobileTab('output');

    try {
      const response = await submitProblemSolution(targetSlug, {
        language,
        sourceCode: currentCode,
        idempotencyKey: resolvedKey.key,
      });

      if (activeSlugRef.current !== targetSlug) return;

      if (isQueuedOrRunningJob(response)) {
        startJobPolling(response);
        return;
      }

      pendingSubmitRef.current = null;
      const resultPayload =
        response?.status === 'COMPLETED' ? normalizeCompletedJobToResult(response) : response;
      setSubmitResult(resultPayload);
      await Promise.all([loadHistory(), refreshUser()]);
    } catch (error) {
      if (activeSlugRef.current !== targetSlug) return;
      // Clear key on deterministic 4xx rejection so next click submits fresh code cleanly
      if (error.status && error.status >= 400 && error.status < 500) {
        pendingSubmitRef.current = null;
      }
      setSubmitResult(null);
      setExecutionError(
        error.details || {
          kind: 'server_error',
          status: error.status ?? null,
          title: 'Could Not Submit Solution',
          message: error.message,
        },
      );
    } finally {
      if (activeSlugRef.current === targetSlug) {
        setIsExecuting(false);
      }
    }
  };

  const loadingProblem = retryingProblem || loadedSlug !== slug;
  const historyLoading =
    isAuthenticated && problemLoaded && (retryingHistory || historySlug !== slug);

  if (loadingProblem) {
    return (
      <div className="flex min-h-[calc(100vh-4.25rem)] items-center justify-center bg-[#FAF7F2] px-4">
        <div className="rounded-2xl border border-[#E6E0D6] bg-white px-8 py-6">
          <LoadingLines text="Loading" subtext="Preparing coding workspace..." />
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
          className="rounded-2xl border border-rose-200 bg-white p-6 text-sm text-[#18181B]"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold text-rose-800">
                  {isNotFound ? 'Problem Not Found' : problemError?.title || 'Unable to Load Problem'}
                </h1>
                <p className="mt-1.5 font-sans text-xs leading-[1.65] text-[#57534E]">
                  {problemError?.message || 'This problem could not be found or is not available right now.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {!isNotFound && (
                  <button
                    type="button"
                    onClick={handleRetryProblem}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                <Link
                  to="/home"
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-medium text-white transition-colors duration-200 hover:bg-[#C2410C]"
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
  const lastVerdictRaw = activeOutcome
    ? activeOutcome.type === 'submit'
      ? activeOutcome.data.verdict
      : activeOutcome.data.overallVerdict
    : null;
  const lastTimeMs = activeOutcome ? activeOutcome.data.executionTimeMs : null;

  return (
    <div className="flex min-h-[calc(100vh-4.25rem)] flex-col overflow-x-hidden bg-[#FAF7F2] text-[#18181B] lg:h-[calc(100vh-4.25rem)] lg:overflow-hidden">
      {/* 1. Compact Workspace Top Header */}
      <div className="flex min-h-[3.5rem] shrink-0 items-center justify-between gap-3 border-b border-[#E6E0D6] bg-white px-3 py-2 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Link
            to={backPath}
            aria-label={`Back to ${problem.subjectName || 'Subject'} problems`}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Back</span>
          </Link>

          <nav
            aria-label="Workspace breadcrumb"
            className="flex min-w-0 items-center gap-1 font-sans text-sm"
          >
            <Link
              to="/home"
              className="hidden shrink-0 text-[#57534E] transition-colors hover:text-[#18181B] md:inline"
            >
              Subjects
            </Link>
            <ChevronRight
              className="hidden h-3.5 w-3.5 shrink-0 text-[#A8A29E] md:inline"
              aria-hidden="true"
            />
            <Link
              to={backPath}
              className="hidden max-w-[160px] truncate text-[#57534E] transition-colors hover:text-[#18181B] sm:inline"
            >
              {problem.subjectName || 'Track'}
            </Link>
            <ChevronRight
              className="hidden h-3.5 w-3.5 shrink-0 text-[#A8A29E] sm:inline"
              aria-hidden="true"
            />
            <span className="truncate font-semibold text-[#18181B]">
              {problem.title}
            </span>
          </nav>
        </div>

        {/* Right: Difficulty & XP Pill + Live Student XP + Handle */}
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`hidden items-center rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums sm:inline-flex ${getDifficultyBadgeClass(problem.difficulty)}`}
          >
            {formatDifficultyLabel(problem.difficulty)} • {problem.xpReward} XP
          </span>

          {isAuthenticated && user ? (
            <>
              <span className="inline-flex min-h-[34px] items-center rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#D95D24]">
                {typeof user.totalXp === 'number' ? user.totalXp : 0} XP
              </span>
              <span className="hidden min-h-[34px] items-center rounded-lg border border-[#E6E0D6] bg-white px-2.5 py-1 font-mono text-xs font-medium text-[#18181B] md:inline-flex">
                @{user.username}
              </span>
            </>
          ) : (
            !authLoading && (
              <Link
                to="/auth"
                state={{ from: location.pathname }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-3 py-1.5 text-xs font-medium text-white transition-colors duration-200 hover:bg-[#C2410C]"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">Sign In to Solve</span>
                <span className="sm:hidden">Sign In</span>
              </Link>
            )
          )}
        </div>
      </div>

      {/* Mobile & Tablet Segmented Switcher (< lg) */}
      <LayoutGroup id="workspace-mobile-tabs">
        <div
          role="tablist"
          aria-label="Workspace panels"
          className="grid shrink-0 grid-cols-3 gap-1 border-b border-[#E6E0D6] bg-[#FAF7F2] p-1.5 lg:hidden"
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
                  'relative min-h-[40px] overflow-hidden rounded-md text-xs font-semibold transition-colors duration-200',
                  isSelected
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#57534E] hover:text-[#18181B]',
                ].join(' ')}
              >
                {isSelected && (
                  <motion.span
                    layoutId="mobileWorkspaceTab"
                    layoutDependency={mobileTab}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-md bg-[#18181B]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* 2. Asymmetric Split Workspace with 12px Warm Ivory Gutter */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 bg-[#FAF7F2] p-2.5 sm:p-3 lg:flex-row lg:overflow-hidden">
        {/* Left Pane (~35%, hidden on desktop when Editor Expand Mode is active) */}
        {!isEditorExpanded && (
          <section
            aria-label="Problem statement"
            className={[
              'min-h-0 flex-col overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white lg:flex lg:h-full lg:w-[35%]',
              mobileTab === 'problem' ? 'flex flex-1' : 'hidden lg:flex',
            ].join(' ')}
          >
            {/* Left Pane Top Tab Bar (Description, My Submissions) */}
            <LayoutGroup id="workspace-left-tabs">
              <div
                role="tablist"
                aria-label="Problem details and submissions"
                className="flex shrink-0 items-center gap-6 border-b border-[#E6E0D6] bg-[#FDFBF7] px-4 sm:px-6"
              >
                {LEFT_PANE_TABS.map((tab) => {
                  const isSelected = leftTab === tab.id;
                  const labelText =
                    tab.id === 'submissions' && isAuthenticated && submissions.length > 0
                      ? `${tab.label} (${submissions.length})`
                      : tab.label;

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setLeftTab(tab.id)}
                      className={[
                        'relative min-h-[44px] py-2.5 text-xs font-semibold transition-colors',
                        isSelected
                          ? 'text-[#18181B]'
                          : 'text-[#57534E] hover:text-[#18181B]',
                      ].join(' ')}
                    >
                      <span>{labelText}</span>
                      {isSelected && (
                        <motion.span
                          layoutId="workspaceLeftTab"
                          layoutDependency={leftTab}
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#D95D24]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>

            {/* Left Pane Scrollable Content */}
            <div className="min-h-0 flex-1 overflow-y-auto">
              <AnimatePresence mode="wait" initial={false}>
                {leftTab === 'description' ? (
                  <motion.div
                    key="description"
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
                  >
                    <ProblemStatementPane problem={problem} />
                  </motion.div>
                ) : (
                  <motion.div
                    key="submissions"
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
                    className="p-4 sm:p-5"
                  >
                    {!isAuthenticated ? (
                      <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                        <p className="text-xs text-[#57534E]">
                          Sign in to view your past submissions for this problem.
                        </p>
                        <Link
                          to="/auth"
                          state={{ from: location.pathname }}
                          className="inline-flex min-h-[38px] items-center rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-medium text-white transition-colors duration-200 hover:bg-[#C2410C]"
                        >
                          Sign In
                        </Link>
                      </div>
                    ) : historyLoading ? (
                      <div className="py-6">
                        <LoadingLines text="Loading" subtext="Loading submission history..." />
                      </div>
                    ) : historyError ? (
                      <div className="space-y-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B]">
                        <p>{historyError.message}</p>
                        <button
                          type="button"
                          onClick={loadHistory}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3 py-1 text-[11px] font-semibold text-[#991B1B]"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          <span>Retry</span>
                        </button>
                      </div>
                    ) : submissions.length === 0 ? (
                      <p className="py-8 text-center text-xs text-[#57534E]">
                        No submissions recorded for this problem yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[400px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#E6E0D6] font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                              <th className="py-2 pr-2">Verdict</th>
                              <th className="px-2 py-2">Lang</th>
                              <th className="px-2 py-2">Time</th>
                              <th className="px-2 py-2">XP</th>
                              <th className="py-2 pl-2 text-right">Submitted</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E6E0D6]">
                            {submissions.map((item) => (
                              <tr key={item.id} className="hover:bg-[#FAF7F2]/60">
                                <td className="py-2.5 pr-2">
                                  <SubmissionVerdictPill verdict={item.verdict} />
                                </td>
                                <td className="px-2 py-2.5 font-mono text-[11px] text-[#18181B]">
                                  {item.language}
                                </td>
                                <td className="px-2 py-2.5 font-mono text-[11px] font-medium tabular-nums text-[#57534E]">
                                  {item.executionTimeMs != null ? `${item.executionTimeMs} ms` : '--'}
                                </td>
                                <td className="px-2 py-2.5 font-mono text-[11px] font-medium tabular-nums text-[#047857]">
                                  {item.xpAwarded > 0 ? `+${item.xpAwarded}` : '0'}
                                </td>
                                <td className="py-2.5 pl-2 text-right font-mono text-[11px] tabular-nums text-[#57534E]">
                                  {formatSubmissionTimestamp(item.createdAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>
        )}

        {/* Right Pane — Larger Coding Block (~65%, or 100% when expanded) */}
        <motion.section
          layout={!shouldReduceMotion}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          aria-label="Code editor and output"
          className={[
            'min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white lg:flex lg:h-full',
            isEditorExpanded ? 'lg:w-full' : 'lg:w-[65%]',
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
              onLanguageChange={handleLanguageChange}
              code={currentCode}
              onCodeChange={handleCodeChange}
              onResetCode={handleResetCode}
              isExpanded={isEditorExpanded}
              onToggleExpand={() => setIsEditorExpanded((prev) => !prev)}
            />
          </div>

          {/* Collapsible Console & Test Cases Drawer */}
          <div
            className={[
              'shrink-0 flex-col overflow-hidden',
              mobileTab === 'output' ? 'flex flex-1 lg:flex-initial' : 'hidden lg:flex',
            ].join(' ')}
          >
            <OutputConsolePane
              problem={problem}
              isOpen={isConsoleOpen}
              onToggleOpen={() => setIsConsoleOpen((prev) => !prev)}
              executionMode={executionMode}
              isExecuting={isExecuting}
              activeJob={activeJob}
              runResult={runResult}
              submitResult={submitResult}
              executionError={executionError}
              onRetryPoll={handleRetryPoll}
              forceExpanded={mobileTab === 'output'}
            />
          </div>

          {/* Sticky Bottom Action Bar */}
          <div className="sticky bottom-0 z-20 flex shrink-0 items-center justify-between gap-3 border-t border-[#E6E0D6] bg-white px-4 py-3">
            <span className="hidden font-mono text-[11px] font-medium tabular-nums text-[#57534E] sm:inline">
              {!isAuthenticated
                ? 'Sign in required to run or submit'
                : lastVerdictRaw
                  ? `Last result: ${getVerdictDisplay(lastVerdictRaw).label}${lastTimeMs != null ? ` (${lastTimeMs} ms)` : ''}`
                  : 'Ready to run'}
            </span>

            <div className="flex w-full items-center justify-end gap-2.5 sm:w-auto">
              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                onClick={handleRunCode}
                disabled={isExecuting || Boolean(activeJob) || authLoading}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:bg-[#FAF7F2] disabled:opacity-60 sm:flex-initial"
              >
                {isExecuting && executionMode === 'run' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Run Code</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                onClick={handleSubmitSolution}
                disabled={isExecuting || Boolean(activeJob) || authLoading}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#D95D24] px-5 py-2 text-xs font-medium text-white transition-colors duration-200 hover:bg-[#C2410C] disabled:opacity-60 sm:flex-initial"
              >
                {isExecuting && executionMode === 'submit' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Submit Solution</span>
              </motion.button>
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
