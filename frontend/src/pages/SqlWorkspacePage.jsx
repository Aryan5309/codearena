import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Database,
  History,
  Loader2,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { fetchExecutionCapabilities } from '../services/executionService';
import {
  fetchSqlChallengeDetail,
  fetchSqlChallengeSubmissions,
  runSqlQuery,
  submitSqlQuery,
} from '../services/sqlService';
import {
  DEFAULT_EXECUTION_CAPABILITIES,
  clearDraft,
  isWalkthroughDismissed,
  loadDraft,
  loadEditorPrefs,
  saveDraft,
  saveEditorPrefs,
  setWalkthroughDismissed,
} from '../utils/editorConfig';
import {
  SQL_UNAVAILABLE_MESSAGE,
  getDifficultyBadgeClass,
  getSqlVerdictMeta,
} from '../utils/sqlPracticeUtils';
import { computeExecutionGateState } from '../utils/diagnostics/validationGate';
import { useCodeDiagnostics } from '../hooks/useCodeDiagnostics';
import SqlEditorPane from '../components/sql/SqlEditorPane';
import SqlResultPanel from '../components/sql/SqlResultPanel';
import SqlSampleTablesPanel from '../components/sql/SqlSampleTablesPanel';
import EditorWalkthrough from '../components/editor/EditorWalkthrough';

const MOBILE_TABS = [
  { id: 'description', label: 'Description' },
  { id: 'editor', label: 'SQL Editor' },
  { id: 'tables', label: 'Tables' },
  { id: 'results', label: 'Results' },
];

const LEFT_TABS = [
  { id: 'description', label: 'Description' },
  { id: 'tables', label: 'Tables' },
  { id: 'submissions', label: 'My Submissions' },
];

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function SqlWorkspacePage() {
  const { slug = 'dbms', challengeId = '' } = useParams();
  const [capabilities, setCapabilities] = useState(DEFAULT_EXECUTION_CAPABILITIES);
  const [prefs, setPrefs] = useState(() => loadEditorPrefs());
  const [walkthroughOpen, setWalkthroughOpen] = useState(() => !isWalkthroughDismissed());

  const [challenge, setChallenge] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [query, setQuery] = useState('');
  const [savedQuery, setSavedQuery] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [fetchedSlug, setFetchedSlug] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  const [leftTab, setLeftTab] = useState('description');
  const [mobileTab, setMobileTab] = useState('description');
  const [busyAction, setBusyAction] = useState(null);
  const [resultState, setResultState] = useState({ status: 'empty' });
  const [historyError, setHistoryError] = useState('');

  const sqlScopeKey = `sql:${challengeId}`;

  useEffect(() => {
    const controller = new AbortController();
    fetchExecutionCapabilities({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setCapabilities(data);
        }
      })
      .catch(() => {
        // Fails closed to disabled SQL execution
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
    if (!challengeId) return;
    let active = true;
    fetchSqlChallengeDetail(challengeId)
      .then((detail) => {
        if (!active) return;
        const starter = detail?.starterQuery || '';
        const draft = loadDraft(`sql:${challengeId}`, starter);
        setChallenge(detail);
        setQuery(draft.code);
        setSavedQuery(draft.code);
        setLastSavedAt(draft.savedAt);
        setErrorMessage('');
        setFetchedSlug(`${challengeId}:${retryToken}`);
      })
      .catch((error) => {
        if (!active) return;
        setChallenge(null);
        setErrorMessage(error.message || 'Unable to load SQL challenge.');
        setFetchedSlug(`${challengeId}:${retryToken}`);
      });

    fetchSqlChallengeSubmissions(challengeId)
      .then((list) => {
        if (active) {
          setSubmissions(Array.isArray(list) ? list : []);
          setHistoryError('');
        }
      })
      .catch((error) => {
        if (active) {
          setSubmissions([]);
          setHistoryError(error.message || 'Could not load submission history.');
        }
      });

    return () => {
      active = false;
    };
  }, [challengeId, retryToken]);

  const loading = fetchedSlug !== `${challengeId}:${retryToken}`;
  const isDirty = query !== savedQuery;

  const sqlDiagnostics = useCodeDiagnostics({
    language: 'sql',
    sourceCode: query,
    fileName: 'query.sql',
    schemaSummaryJson: challenge?.schemaSummaryJson || null,
    enabled: Boolean(challenge) && !loading,
  });

  const sqlGate = useMemo(
    () =>
      computeExecutionGateState({
        language: 'sql',
        sourceCode: query,
        isSql: true,
        diagnostics: sqlDiagnostics.diagnostics,
        diagnosticsStatus: sqlDiagnostics.status,
        capabilities,
        isExecuting: Boolean(busyAction),
      }),
    [busyAction, capabilities, query, sqlDiagnostics.diagnostics, sqlDiagnostics.status],
  );

  // Debounced localStorage draft persistence per SQL challenge
  useEffect(() => {
    if (!challenge || loading || query === savedQuery) return undefined;
    const starter = challenge.starterQuery || '';
    const timer = window.setTimeout(() => {
      const res = saveDraft(sqlScopeKey, query, starter);
      if (res.saved) {
        setSavedQuery(query);
        setLastSavedAt(res.savedAt);
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [challenge, loading, query, savedQuery, sqlScopeKey]);

  const handleSaveDraft = useCallback(() => {
    if (!challenge) return false;
    const res = saveDraft(sqlScopeKey, query, challenge.starterQuery || '');
    if (res.saved) {
      setSavedQuery(query);
      setLastSavedAt(res.savedAt);
    }
    return res.saved;
  }, [challenge, query, sqlScopeKey]);

  const handleResetQuery = useCallback(() => {
    const starter = challenge?.starterQuery || '';
    clearDraft(sqlScopeKey);
    setQuery(starter);
    setSavedQuery(starter);
    setLastSavedAt(null);
  }, [challenge?.starterQuery, sqlScopeKey]);

  const handleClearQuery = useCallback(() => {
    setQuery('');
  }, []);

  const handleExecute = async (action) => {
    if (!challenge || busyAction) return;
    if (sqlGate.validationBlocked) {
      setResultState({
        status: 'error',
        message: sqlGate.runBlockReason || 'Fix SQL syntax errors before running or submitting.',
      });
      setMobileTab('results');
      return;
    }
    if (!capabilities.sqlExecutionEnabled) {
      setResultState({ status: 'unavailable', message: SQL_UNAVAILABLE_MESSAGE });
      setMobileTab('results');
      return;
    }
    if (!query.trim()) {
      setResultState({ status: 'error', message: 'Please enter a SQL query before running or submitting.' });
      setMobileTab('results');
      return;
    }

    setBusyAction(action);
    setResultState({ status: 'loading' });
    setMobileTab('results');

    try {
      const fn = action === 'submit' ? submitSqlQuery : runSqlQuery;
      const data = await fn(challenge.slug, query);
      // Future real sandbox response path (currently unreachable while SQL_RUNNER_ENABLED=false)
      setResultState({
        status: 'result',
        verdict: data?.verdict,
        columns: data?.columns || [],
        rows: data?.rows || [],
        executionTimeMs: data?.executionTimeMs,
        truncated: Boolean(data?.truncated),
      });
    } catch (error) {
      if (error?.unavailable || error?.status === 503) {
        setResultState({ status: 'unavailable', message: SQL_UNAVAILABLE_MESSAGE });
      } else {
        setResultState({ status: 'error', message: error.message || 'Could not execute SQL request.' });
      }
    } finally {
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-xs text-[#57534E]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
        Loading SQL workspace...
      </div>
    );
  }

  if (errorMessage || !challenge) {
    return (
      <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-900">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold">Could not open SQL challenge</p>
            <p className="mt-1">{errorMessage || 'Challenge not found.'}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setRetryToken((t) => t + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 font-semibold text-rose-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
          <Link
            to={`/subjects/${encodeURIComponent(slug)}/sql-practice`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D95D24] px-3.5 py-2 font-semibold text-white"
          >
            Back to SQL Library
          </Link>
        </div>
      </div>
    );
  }

  const descriptionContent = (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className={`rounded border px-2 py-0.5 font-mono font-semibold ${getDifficultyBadgeClass(challenge.difficulty)}`}>
            {challenge.difficulty}
          </span>
          {challenge.topicName && (
            <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2 py-0.5 text-[#57534E]">
              {challenge.topicName}
            </span>
          )}
          <span className="rounded border border-[#E6E0D6] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#57534E]">
            {challenge.challengeMode}
          </span>
          <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#D95D24]">
            <Zap className="h-3 w-3" aria-hidden="true" />+{challenge.xpReward} XP
          </span>
          {challenge.solved && (
            <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Solved
            </span>
          )}
        </div>
        <h1 className="font-display text-xl font-bold tracking-[-0.02em] text-[#18181B]">
          {challenge.title}
        </h1>
      </div>

      <div className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed text-[#44403C]">
        {challenge.statement}
      </div>

      <div className="rounded-xl border border-[#E6E0D6] bg-[#FAF7F2] p-3.5 text-xs text-[#57534E]">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#18181B]">
          Evaluation Rules
        </p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4">
          <li>Row order: {challenge.orderSensitive ? 'Strict (must match exact order)' : 'Flexible (order ignored, duplicates preserved)'}</li>
          <li>Column names: {challenge.caseSensitiveColumns ? 'Case-sensitive' : 'Case-insensitive'}</li>
          <li>Execution limits: {challenge.maxExecutionMs} ms timeout · max {challenge.maxRows} rows</li>
        </ul>
      </div>
    </div>
  );

  const historyContent = (
    <div className="space-y-3">
      {historyError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
          {historyError}
        </p>
      ) : submissions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E6E0D6] bg-[#FAF7F2] p-6 text-center text-xs text-[#57534E]">
          <History className="mx-auto mb-2 h-5 w-5 text-[#A1A1AA]" aria-hidden="true" />
          <p>No SQL submissions recorded for this challenge yet.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {submissions.map((item) => {
            const meta = getSqlVerdictMeta(item.verdict);
            return (
              <div key={item.id} className="space-y-1.5 rounded-xl border border-[#E6E0D6] bg-white p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                  <span className="font-mono text-[10px] text-[#57534E]">{formatDate(item.createdAt)}</span>
                </div>
                <p className="font-mono text-[11px] text-[#57534E]">
                  {item.passedCount}/{item.totalCount} passed
                  {item.executionTimeMs != null ? ` · ${item.executionTimeMs} ms` : ''}
                  {item.xpAwarded > 0 ? ` · +${item.xpAwarded} XP` : ''}
                </p>
                {item.errorMessage && (
                  <p className="text-[11px] text-rose-700">{item.errorMessage}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4 pb-8">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            to={`/subjects/${encodeURIComponent(slug)}/sql-practice`}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-3 py-1.5 font-medium text-[#18181B] hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>SQL Library</span>
          </Link>
          <span className="text-[#A1A1AA]">/</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#57534E]">
            <Database className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
            <span>{challenge.title}</span>
          </span>
        </div>

        <span className={`rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide ${
          capabilities.sqlExecutionEnabled
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'border-amber-200 bg-amber-50 text-amber-800'
        }`}>
          {capabilities.sqlExecutionEnabled ? 'Sandbox Ready' : 'Sandbox Disabled'}
        </span>
      </div>

      {/* Mobile Tab Bar */}
      <div
        role="tablist"
        aria-label="SQL workspace sections"
        className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-xl border border-[#E6E0D6] bg-white p-1 lg:hidden"
      >
        {MOBILE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mobileTab === tab.id}
            onClick={() => setMobileTab(tab.id)}
            className={[
              'min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              mobileTab === tab.id
                ? 'bg-[#D95D24] text-white'
                : 'text-[#57534E] hover:text-[#18181B]',
            ].join(' ')}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Mobile Single-Panel View */}
      <div className="space-y-4 lg:hidden">
        {mobileTab === 'description' && (
          <div className="rounded-2xl border border-[#E6E0D6] bg-white p-5">
            {descriptionContent}
          </div>
        )}
        {mobileTab === 'editor' && (
          <SqlEditorPane
            query={query}
            onQueryChange={setQuery}
            onResetQuery={handleResetQuery}
            onClearQuery={handleClearQuery}
            onSaveDraft={handleSaveDraft}
            onRun={() => void handleExecute('run')}
            onSubmit={() => void handleExecute('submit')}
            busyAction={busyAction}
            executionEnabled={capabilities.sqlExecutionEnabled}
            diagnosticsState={sqlDiagnostics}
            gateState={sqlGate}
            isDirty={isDirty}
            lastSavedAt={lastSavedAt}
            prefs={prefs}
            onPrefsChange={handlePrefsChange}
            onOpenWalkthrough={() => setWalkthroughOpen(true)}
          />
        )}
        {mobileTab === 'tables' && (
          <div className="rounded-2xl border border-[#E6E0D6] bg-white p-5">
            <SqlSampleTablesPanel
              schemaSummaryJson={challenge.schemaSummaryJson}
              sampleTestCases={challenge.sampleTestCases}
            />
          </div>
        )}
        {mobileTab === 'results' && (
          <div className="space-y-4">
            <SqlResultPanel resultState={resultState} />
            <div className="rounded-2xl border border-[#E6E0D6] bg-white p-4">
              <h3 className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                My Submissions
              </h3>
              {historyContent}
            </div>
          </div>
        )}
      </div>

      {/* Desktop Split Workspace */}
      <div className="hidden gap-4 lg:grid lg:grid-cols-[minmax(360px,42%)_1fr]">
        {/* Left Pane */}
        <section className="flex max-h-[760px] flex-col overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white">
          <div className="flex border-b border-[#E6E0D6] bg-[#FDFBF7] px-2 pt-2" role="tablist">
            {LEFT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={leftTab === tab.id}
                onClick={() => setLeftTab(tab.id)}
                className={[
                  'rounded-t-lg px-3.5 py-2 text-xs font-semibold transition-colors',
                  leftTab === tab.id
                    ? 'border border-b-0 border-[#E6E0D6] bg-white text-[#18181B]'
                    : 'text-[#57534E] hover:text-[#18181B]',
                ].join(' ')}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            {leftTab === 'description' && descriptionContent}
            {leftTab === 'tables' && (
              <SqlSampleTablesPanel
                schemaSummaryJson={challenge.schemaSummaryJson}
                sampleTestCases={challenge.sampleTestCases}
              />
            )}
            {leftTab === 'submissions' && historyContent}
          </div>
        </section>

        {/* Right Pane: Editor + Results */}
        <div className="flex min-h-[680px] flex-col gap-4">
          <SqlEditorPane
            query={query}
            onQueryChange={setQuery}
            onResetQuery={handleResetQuery}
            onClearQuery={handleClearQuery}
            onSaveDraft={handleSaveDraft}
            onRun={() => void handleExecute('run')}
            onSubmit={() => void handleExecute('submit')}
            busyAction={busyAction}
            executionEnabled={capabilities.sqlExecutionEnabled}
            diagnosticsState={sqlDiagnostics}
            gateState={sqlGate}
            isDirty={isDirty}
            lastSavedAt={lastSavedAt}
            prefs={prefs}
            onPrefsChange={handlePrefsChange}
            onOpenWalkthrough={() => setWalkthroughOpen(true)}
          />
          <SqlResultPanel resultState={resultState} />
        </div>
      </div>

      <EditorWalkthrough
        isOpen={walkthroughOpen}
        mode="sql"
        runSupported={capabilities.sqlExecutionEnabled}
        submitSupported={capabilities.sqlExecutionEnabled}
        onClose={handleCloseWalkthrough}
      />
    </div>
  );
}
