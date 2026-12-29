import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Info,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Send,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import LoadingLines from '../components/ui/LoadingLines';
import { fetchExecutionCapabilities } from '../services/executionService';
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
  DEFAULT_EXECUTION_CAPABILITIES,
  clearDraft,
  isPracticalFrontendProblem,
  loadDraft,
  loadEditorPrefs,
  resolveDefaultLanguage,
  resolveEditorConfig,
  saveDraft,
  saveEditorPrefs,
  setWalkthroughDismissed,
} from '../utils/editorConfig';
import {
  buildAcceptedCelebration,
  getVerdictDisplay,
  selectActiveExecutionOutcome,
} from '../utils/workspaceUtils';
import { computeExecutionGateState } from '../utils/diagnostics/validationGate';
import { useCodeDiagnostics } from '../hooks/useCodeDiagnostics';
import ProblemStatementPane from '../components/workspace/ProblemStatementPane';
import CodeEditorPane from '../components/workspace/CodeEditorPane';
import OutputConsolePane from '../components/workspace/OutputConsolePane';
import AcceptedCelebrationModal from '../components/workspace/AcceptedCelebrationModal';
import PracticalFrontendWorkspace from '../components/editor/PracticalFrontendWorkspace';
import EditorWalkthrough from '../components/editor/EditorWalkthrough';

const MOBILE_TABS = [
  { id: 'problem', label: 'Problem' },
  { id: 'code', label: 'Code' },
  { id: 'output', label: 'Output' },
];

const LEFT_PANE_TABS = [
  { id: 'description', label: 'Description' },
  { id: 'submissions', label: 'Submissions' },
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
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { user, isAuthenticated, isLoading: authLoading, refreshUser } = useAuth();

  const [problem, setProblem] = useState(null);
  const [loadedSlug, setLoadedSlug] = useState('');
  const [retryingProblem, setRetryingProblem] = useState(false);
  const [problemError, setProblemError] = useState(null);

  const [capabilities, setCapabilities] = useState(DEFAULT_EXECUTION_CAPABILITIES);
  const capabilitiesRef = useRef(DEFAULT_EXECUTION_CAPABILITIES);
  const [prefs, setPrefs] = useState(() => loadEditorPrefs());
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);

  const [language, setLanguage] = useState(null);
  // Persist source code per `${slug}:${language}` in memory + localStorage
  const [codeStore, setCodeStore] = useState({});
  const [savedSnapshotStore, setSavedSnapshotStore] = useState({});
  const [draftMetaStore, setDraftMetaStore] = useState({});

  const [leftTab, setLeftTab] = useState('description');
  const [mobileTab, setMobileTabState] = useState(() => {
    if (typeof window === 'undefined' || !slug) return 'problem';
    try {
      const saved = window.sessionStorage.getItem(`codearena:workspace-tab:${slug}`);
      return saved === 'code' || saved === 'output' ? saved : 'problem';
    } catch {
      return 'problem';
    }
  });
  const setMobileTab = useCallback(
    (nextTab) => {
      setMobileTabState(nextTab);
      if (typeof window !== 'undefined' && slug) {
        try {
          window.sessionStorage.setItem(`codearena:workspace-tab:${slug}`, nextTab);
        } catch {
          // ignore storage errors
        }
      }
    },
    [slug],
  );
  const [isEditorExpanded, setIsEditorExpanded] = useState(false);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);
  const [consoleTab, setConsoleTab] = useState('result');

  const [executionMode, setExecutionMode] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeJob, setActiveJob] = useState(null);
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [celebration, setCelebration] = useState(null);
  const [hintsRefreshToken, setHintsRefreshToken] = useState(0);
  const [executionError, setExecutionError] = useState(null);
  const pollerRef = useRef(null);
  const completedJobIdsRef = useRef(new Set());
  const celebratedIdsRef = useRef(new Set());
  const problemRef = useRef(null);
  const pendingSubmitRef = useRef(null);
  const retryPollJobRef = useRef(null);
  const activeSlugRef = useRef(slug);

  useEffect(() => {
    problemRef.current = problem;
  }, [problem]);

  const triggerAcceptedCelebration = useCallback((resultPayload) => {
    const payload = buildAcceptedCelebration(resultPayload, {
      mode: 'submit',
      problem: problemRef.current,
      seenIds: celebratedIdsRef.current,
    });
    if (!payload) return;
    if (payload.dedupeKey) {
      celebratedIdsRef.current.add(payload.dedupeKey);
    }
    setCelebration(payload);
  }, []);

  useEffect(() => {
    capabilitiesRef.current = capabilities;
  }, [capabilities]);

  useEffect(() => {
    const controller = new AbortController();
    fetchExecutionCapabilities({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setCapabilities(data);
        }
      })
      .catch(() => {
        // Fails closed to DEFAULT_EXECUTION_CAPABILITIES
      });
    return () => controller.abort();
  }, []);

  const handlePrefsChange = useCallback((nextPrefs) => {
    setPrefs(nextPrefs);
    saveEditorPrefs(nextPrefs);
  }, []);

  const handleCloseWalkthrough = useCallback(() => {
    setWalkthroughDismissed(true);
    setWalkthroughOpen(false);
  }, []);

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
        setLanguage(resolveDefaultLanguage(data, capabilitiesRef.current));
        setActiveJob(null);
        setIsExecuting(false);
        setRunResult(null);
        setSubmitResult(null);
        setCelebration(null);
        setExecutionError(null);
        setExecutionMode(null);
        setIsConsoleOpen(false);
        setLeftTab('description');
        try {
          const savedTab = window.sessionStorage.getItem(`codearena:workspace-tab:${targetSlug}`);
          setMobileTabState(savedTab === 'code' || savedTab === 'output' ? savedTab : 'problem');
        } catch {
          setMobileTabState('problem');
        }
        setLoadedSlug(targetSlug);
      })
      .catch((error) => {
        if (!active || activeSlugRef.current !== targetSlug) return;
        setProblem(null);
        setActiveJob(null);
        setIsExecuting(false);
        setRunResult(null);
        setSubmitResult(null);
        setCelebration(null);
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
      setLanguage(resolveDefaultLanguage(data, capabilitiesRef.current));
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

  const isPractical = isPracticalFrontendProblem(problem);
  const editorConfig = useMemo(() => {
    if (!problem) return null;
    return resolveEditorConfig({
      problem,
      requestedLanguage: language,
      capabilities,
    });
  }, [problem, language, capabilities]);

  const activeLanguage = editorConfig?.language || 'java';
  const codeKey = `${slug}:${activeLanguage}`;
  const persistedDraft = useMemo(() => {
    if (!editorConfig || !slug) {
      return { code: '', isCustomized: false, hasTemplateUpdate: false, savedAt: null };
    }
    return loadDraft(codeKey, editorConfig.starterCode);
  }, [codeKey, editorConfig, slug]);

  const currentCode =
    codeStore[codeKey] !== undefined ? codeStore[codeKey] : persistedDraft.code;
  const lastSavedCode =
    savedSnapshotStore[codeKey] !== undefined ? savedSnapshotStore[codeKey] : persistedDraft.code;
  const isDirty = currentCode !== lastSavedCode;
  const lastSavedAt = draftMetaStore[codeKey]?.savedAt ?? persistedDraft.savedAt;
  const hasTemplateUpdate = Boolean(
    draftMetaStore[codeKey]?.hasTemplateUpdate ?? persistedDraft.hasTemplateUpdate,
  );

  // Real-time debounced static diagnostics (Java uses layered @lezer/java + in-process javac when available)
  const diagnosticsState = useCodeDiagnostics({
    language: activeLanguage,
    sourceCode: currentCode,
    fileName: editorConfig?.fileName || null,
    requiredClass: editorConfig?.requiredClass || null,
    enabled: problemLoaded && !isPractical && Boolean(editorConfig),
  });

  // Centralized, unbypassable Run / Submit validation gate
  const gateState = useMemo(
    () =>
      computeExecutionGateState({
        language: activeLanguage,
        sourceCode: currentCode,
        isPractical,
        diagnostics: diagnosticsState.diagnostics,
        diagnosticsStatus: diagnosticsState.status,
        capabilities,
        isExecuting,
        hasActiveJob: Boolean(activeJob),
        authLoading,
      }),
    [
      activeJob,
      activeLanguage,
      authLoading,
      capabilities,
      currentCode,
      diagnosticsState.diagnostics,
      diagnosticsState.status,
      isExecuting,
      isPractical,
    ],
  );

  // Gently auto-persist student edits to localStorage so refreshes never wipe progress.
  useEffect(() => {
    if (!editorConfig || !slug || codeStore[codeKey] === undefined) return undefined;
    const timer = window.setTimeout(() => {
      const res = saveDraft(codeKey, codeStore[codeKey], editorConfig.starterCode);
      if (res.saved) {
        setSavedSnapshotStore((prev) => ({ ...prev, [codeKey]: codeStore[codeKey] }));
        setDraftMetaStore((prev) => ({
          ...prev,
          [codeKey]: { savedAt: res.savedAt, hasTemplateUpdate: false },
        }));
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [codeKey, codeStore, editorConfig, slug]);

  const handleSaveDraft = useCallback(() => {
    if (!editorConfig || !slug) return false;
    const res = saveDraft(codeKey, currentCode, editorConfig.starterCode);
    if (res.saved) {
      setSavedSnapshotStore((prev) => ({ ...prev, [codeKey]: currentCode }));
      setDraftMetaStore((prev) => ({
        ...prev,
        [codeKey]: { savedAt: res.savedAt, hasTemplateUpdate: false },
      }));
    }
    return res.saved;
  }, [codeKey, currentCode, editorConfig, slug]);

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    if (!problem) return;
    const nextConfig = resolveEditorConfig({
      problem,
      requestedLanguage: nextLang,
      capabilities,
    });
    const nextKey = `${slug}:${nextConfig.language}`;
    setCodeStore((prev) => {
      if (prev[nextKey] !== undefined) return prev;
      const saved = loadDraft(nextKey, nextConfig.starterCode);
      return { ...prev, [nextKey]: saved.code };
    });
  };

  const handleCodeChange = (nextCode) => {
    setCodeStore((prev) => ({
      ...prev,
      [codeKey]: nextCode,
    }));
  };

  const handleResetCode = () => {
    if (!editorConfig) return;
    clearDraft(codeKey);
    setCodeStore((prev) => ({
      ...prev,
      [codeKey]: editorConfig.starterCode,
    }));
    setSavedSnapshotStore((prev) => ({
      ...prev,
      [codeKey]: editorConfig.starterCode,
    }));
    setDraftMetaStore((prev) => ({
      ...prev,
      [codeKey]: { savedAt: null, hasTemplateUpdate: false },
    }));
  };

  const handleClearCode = () => {
    setCodeStore((prev) => ({
      ...prev,
      [codeKey]: '',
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
    setConsoleTab('result');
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
    setConsoleTab('result');
    setMobileTab('output');
    return false;
  };

  const handleRunCode = async () => {
    if (gateState.validationBlocked) {
      setExecutionMode('run');
      setExecutionError({
        kind: 'validation_error',
        status: 400,
        title: gateState.diagnosticsPending ? 'Diagnostics Pending' : 'Fix Errors Before Running',
        message: gateState.runBlockReason,
      });
      setIsConsoleOpen(true);
      setConsoleTab('result');
      setMobileTab('output');
      return;
    }
    if (isPractical || !capabilities.runSupported) {
      setExecutionMode('run');
      setExecutionError({
        kind: 'service_unavailable',
        status: 503,
        title: 'Live Execution Disabled',
        message:
          capabilities.unavailableReason ||
          'Remote code execution is currently disabled in this environment.',
      });
      setIsConsoleOpen(true);
      setMobileTab('output');
      return;
    }
    if (!requireSignedInForAction()) return;
    if (!ensureCodeNotEmpty('run')) return;

    const targetSlug = slug;
    setIsExecuting(true);
    setExecutionMode('run');
    setRunResult(null);
    setExecutionError(null);
    setIsConsoleOpen(true);
    setConsoleTab('result');
    setMobileTab('output');

    try {
      const response = await runProblemCode(targetSlug, {
        language: activeLanguage,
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
          triggerAcceptedCelebration(normalized);
          // Refresh history & XP strictly once per completed jobId
          if (!completedJobIdsRef.current.has(job.jobId)) {
            completedJobIdsRef.current.add(job.jobId);
            setHintsRefreshToken((prev) => prev + 1);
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
    [slug, stopPolling, loadHistory, refreshUser, setMobileTab, triggerAcceptedCelebration],
  );

  const handleRetryPoll = useCallback(() => {
    const saved = retryPollJobRef.current;
    if (!saved || saved.slug !== slug || !saved.job?.jobId) return;
    startJobPolling(saved.job, { immediate: true });
  }, [slug, startJobPolling]);

  // Recover any active QUEUED/RUNNING job for this problem after page refresh.
  useEffect(() => {
    if (!slug || !isAuthenticated || !problemLoaded || isPractical) return undefined;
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
  }, [slug, isAuthenticated, problemLoaded, isPractical, startJobPolling]);

  const handleSubmitSolution = async () => {
    if (isExecuting || activeJob) return;
    if (gateState.validationBlocked) {
      setExecutionMode('submit');
      setExecutionError({
        kind: 'validation_error',
        status: 400,
        title: gateState.diagnosticsPending ? 'Diagnostics Pending' : 'Fix Errors Before Submitting',
        message: gateState.submitBlockReason,
      });
      setIsConsoleOpen(true);
      setConsoleTab('result');
      setMobileTab('output');
      return;
    }
    if (isPractical || !capabilities.submitSupported) {
      setExecutionMode('submit');
      setExecutionError({
        kind: 'service_unavailable',
        status: 503,
        title: 'Graded Submissions Disabled',
        message:
          capabilities.unavailableReason ||
          'Remote code execution is currently disabled in this environment.',
      });
      setIsConsoleOpen(true);
      setMobileTab('output');
      return;
    }
    if (!requireSignedInForAction()) return;
    if (!ensureCodeNotEmpty('submit')) return;

    const targetSlug = slug;
    const resolvedKey = resolveIdempotencyKey(pendingSubmitRef.current, {
      problemSlug: targetSlug,
      language: activeLanguage,
      sourceCode: currentCode,
    });
    pendingSubmitRef.current = resolvedKey;

    stopPolling();
    setIsExecuting(true);
    setExecutionMode('submit');
    setSubmitResult(null);
    setExecutionError(null);
    setIsConsoleOpen(true);
    setConsoleTab('result');
    setMobileTab('output');

    try {
      const response = await submitProblemSolution(targetSlug, {
        language: activeLanguage,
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
      triggerAcceptedCelebration(resultPayload);
      setHintsRefreshToken((prev) => prev + 1);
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
    <div className="flex min-h-[calc(100dvh-4.25rem)] flex-col overflow-x-hidden bg-[#FAF7F2] text-[#18181B] lg:h-[calc(100dvh-4.25rem)] lg:overflow-hidden">
      {/* 1. Compact LeetCode-style Workspace Header (Run / Submit centered on lg+) */}
      <div className="flex min-h-[3rem] shrink-0 items-center justify-between gap-2 border-b border-[#E6E0D6] bg-white px-3 py-1.5 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 lg:flex-initial lg:max-w-[36%]">
          <Link
            to={backPath}
            aria-label={`Back to ${problem.subjectName || 'Subject'} problems`}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#57534E] transition-colors duration-200 hover:bg-[#FAF7F2] hover:text-[#18181B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Back</span>
          </Link>

          <nav
            aria-label="Workspace breadcrumb"
            className="flex min-w-0 items-center gap-1 font-sans text-xs sm:text-[13px]"
          >
            <Link
              to={backPath}
              className="hidden max-w-[120px] truncate text-[#78716C] transition-colors hover:text-[#18181B] xl:inline"
            >
              {problem.subjectName || 'Track'}
            </Link>
            <ChevronRight
              className="hidden h-3 w-3 shrink-0 text-[#A8A29E] xl:inline"
              aria-hidden="true"
            />
            <span className="truncate font-semibold text-[#18181B]">
              {problem.title}
            </span>
          </nav>
        </div>

        {/* Center (lg+): LeetCode-style compact Run & Submit buttons (reclaims ~68px of code height) */}
        {!isPractical && (
          <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
            <motion.button
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              onClick={handleRunCode}
              disabled={!gateState.canRun}
              aria-label="Run Code"
              title={
                gateState.runBlockReason || 'Run against sample test cases (Ctrl+Enter)'
              }
              className="inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-3 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isExecuting && executionMode === 'run' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Run</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              onClick={handleSubmitSolution}
              disabled={!gateState.canSubmit}
              aria-label="Submit Solution"
              title={
                gateState.submitBlockReason ||
                'Submit solution for full grading including hidden tests'
              }
              className="inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-md bg-[#D95D24] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isExecuting && executionMode === 'submit' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Submit</span>
            </motion.button>
          </div>
        )}

        {/* Right: Compact XP + Status / Auth */}
        <div className="flex shrink-0 items-center gap-2 lg:max-w-[36%] lg:justify-end">
          {lastVerdictRaw && !isPractical && (
            <span className="hidden font-mono text-[11px] font-medium tabular-nums text-[#57534E] xl:inline">
              {getVerdictDisplay(lastVerdictRaw).label}
              {lastTimeMs != null ? ` · ${lastTimeMs} ms` : ''}
            </span>
          )}

          <span
            className={`hidden items-center rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums sm:inline-flex lg:hidden xl:inline-flex ${getDifficultyBadgeClass(problem.difficulty)}`}
          >
            {formatDifficultyLabel(problem.difficulty)} · {problem.xpReward} XP
          </span>

          {isAuthenticated && user ? (
            <span className="inline-flex min-h-[30px] items-center rounded-md bg-[#FAF7F2] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#D95D24]">
              {typeof user.totalXp === 'number' ? user.totalXp : 0} XP
            </span>
          ) : (
            !authLoading && (
              <Link
                to="/auth"
                state={{ from: `${location.pathname}${location.search}${location.hash}` }}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-[#D95D24] px-3 py-1 text-xs font-medium text-white transition-colors duration-200 hover:bg-[#C2410C]"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Sign In</span>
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
          className={[
            'grid shrink-0 gap-1 border-b border-[#E6E0D6] bg-[#FAF7F2] p-1.5 lg:hidden',
            isPractical ? 'grid-cols-2' : 'grid-cols-3',
          ].join(' ')}
        >
          {(isPractical
            ? [
                { id: 'problem', label: 'Problem' },
                { id: 'code', label: 'Editor & Preview' },
              ]
            : MOBILE_TABS
          ).map((tab) => {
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

      {/* 2. Clean 40 / 60 Split Workspace with slim 8px Warm Ivory Gutter */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 bg-[#FAF7F2] p-2 lg:flex-row lg:overflow-hidden">
        {/* Left Pane (~40%, hidden on desktop when Editor Expand Mode is active) */}
        {!isEditorExpanded && (
          <section
            aria-label="Problem statement"
            className={[
              'min-h-0 flex-col overflow-hidden rounded-xl border border-[#E6E0D6] bg-white lg:flex lg:h-full lg:w-[40%]',
              mobileTab === 'problem' ? 'flex flex-1' : 'hidden lg:flex',
            ].join(' ')}
          >
            {/* Left Pane Top Tab Bar (Description, Submissions) */}
            <LayoutGroup id="workspace-left-tabs">
              <div
                role="tablist"
                aria-label="Problem details and submissions"
                className="flex shrink-0 items-center gap-5 border-b border-[#E6E0D6] bg-[#FDFBF7] px-4"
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
                        'relative min-h-[38px] py-2 text-xs font-semibold transition-colors',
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
                    key={`description-${problem.slug}`}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
                  >
                    <ProblemStatementPane
                      key={problem.slug}
                      problem={problem}
                      isAuthenticated={isAuthenticated}
                      hintsRefreshToken={hintsRefreshToken}
                    />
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

        {/* Right Pane — Spacious Coding Block (~60%, or 100% when expanded) */}
        <motion.section
          layout={!shouldReduceMotion}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          aria-label="Code editor and output"
          className={[
            'scroll-mt-20 min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#E6E0D6] bg-white lg:flex lg:h-full',
            isEditorExpanded ? 'lg:w-full' : 'lg:w-[60%]',
            mobileTab === 'code' || mobileTab === 'output' ? 'flex' : 'hidden lg:flex',
          ].join(' ')}
        >
          {isPractical && editorConfig ? (
            <PracticalFrontendWorkspace
              key={problem.slug}
              problem={problem}
              config={editorConfig}
              code={currentCode}
              onCodeChange={handleCodeChange}
              onSave={handleSaveDraft}
              onReset={handleResetCode}
              onClear={handleClearCode}
              isDirty={isDirty}
              lastSavedAt={lastSavedAt}
              prefs={prefs}
              onPrefsChange={handlePrefsChange}
              isExpanded={isEditorExpanded}
              onToggleExpand={() => setIsEditorExpanded((prev) => !prev)}
              onOpenWalkthrough={() => setWalkthroughOpen(true)}
            />
          ) : (
            <>
              {/* Code Editor stays mounted at all times */}
              <div
                className={[
                  'min-h-0 flex-1 flex-col overflow-hidden',
                  mobileTab === 'code' ? 'flex' : 'hidden lg:flex',
                ].join(' ')}
              >
                <CodeEditorPane
                  config={editorConfig}
                  subjectSlug={problem.subjectSlug}
                  onLanguageChange={handleLanguageChange}
                  code={currentCode}
                  onCodeChange={handleCodeChange}
                  onResetCode={handleResetCode}
                  onClearCode={handleClearCode}
                  onSaveDraft={handleSaveDraft}
                  onRunCode={handleRunCode}
                  canRun={gateState.canRun}
                  diagnosticsState={diagnosticsState}
                  gateState={gateState}
                  isDirty={isDirty}
                  lastSavedAt={lastSavedAt}
                  hasTemplateUpdate={hasTemplateUpdate}
                  prefs={prefs}
                  onPrefsChange={handlePrefsChange}
                  isExpanded={isEditorExpanded}
                  onToggleExpand={() => setIsEditorExpanded((prev) => !prev)}
                  onOpenWalkthrough={() => setWalkthroughOpen(true)}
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
                  onEnsureOpen={() => setIsConsoleOpen(true)}
                  activeTab={consoleTab}
                  onTabChange={setConsoleTab}
                  executionMode={executionMode}
                  isExecuting={isExecuting}
                  activeJob={activeJob}
                  runResult={runResult}
                  submitResult={submitResult}
                  executionError={executionError}
                  onRetryPoll={handleRetryPoll}
                  forceExpanded={mobileTab === 'output'}
                  runSupported={capabilities.runSupported}
                  submitSupported={capabilities.submitSupported}
                />
              </div>

              {/* Honest upfront banner when remote execution is disabled */}
              {(!capabilities.runSupported || !capabilities.submitSupported) && (
                <div
                  role="status"
                  className="flex shrink-0 items-start gap-2 border-t border-amber-200 bg-amber-50 px-3.5 py-1.5 text-[11px] leading-relaxed text-amber-900"
                >
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>
                    {capabilities.unavailableReason ||
                      'Live code execution is currently disabled in this environment. You can write code, inspect starter templates, and save drafts locally.'}
                  </span>
                </div>
              )}

              {/* Mobile-only Sticky Bottom Action Bar (desktop Run/Submit live in top bar) */}
              <div className="sticky bottom-0 z-20 flex shrink-0 items-center justify-end gap-2 border-t border-[#E6E0D6] bg-white px-3 py-2.5 lg:hidden">
                <motion.button
                  type="button"
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                  onClick={handleRunCode}
                  disabled={!gateState.canRun}
                  aria-label="Run Code"
                  title={
                    gateState.runBlockReason || 'Run against visible sample test cases (Ctrl+Enter)'
                  }
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:bg-[#FAF7F2] disabled:cursor-not-allowed disabled:opacity-55"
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
                  disabled={!gateState.canSubmit}
                  aria-label="Submit Solution"
                  title={
                    gateState.submitBlockReason ||
                    'Submit solution for full grading including hidden tests'
                  }
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#D95D24] px-5 py-2 text-xs font-medium text-white transition-colors duration-200 hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {isExecuting && executionMode === 'submit' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Submit Solution</span>
                </motion.button>
              </div>
            </>
          )}
        </motion.section>
      </div>

      <EditorWalkthrough
        isOpen={walkthroughOpen}
        mode={isPractical ? 'practical' : 'coding'}
        runSupported={capabilities.runSupported}
        submitSupported={capabilities.submitSupported}
        onClose={handleCloseWalkthrough}
      />

      <AcceptedCelebrationModal
        celebration={celebration}
        onAcknowledge={() => {
          setCelebration(null);
          navigate(backPath);
        }}
        onStay={() => setCelebration(null)}
      />
    </div>
  );
}
