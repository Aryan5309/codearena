import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  History,
  ListChecks,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import McqQuizPanel from '../components/mcq/McqQuizPanel';
import { fetchSubjects } from '../services/catalogService';
import {
  fetchMcqAttemptHistory,
  fetchMcqQuestions,
  fetchSubjectTopics,
} from '../services/learningService';
import {
  MCQ_DIFFICULTY_OPTIONS,
  formatScorePercent,
} from '../utils/learningUtils';

export default function McqPracticePage() {
  const { slug: routeSlug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, refreshUser } = useAuth();

  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(
    routeSlug || searchParams.get('subjectSlug') || 'dsa',
  );
  const [selectedTopic, setSelectedTopic] = useState(searchParams.get('topicSlug') || '');
  const [difficulty, setDifficulty] = useState(searchParams.get('difficulty') || 'ALL');
  const [activeView, setActiveView] = useState('quiz'); // 'quiz' | 'history'

  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // History state
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    fetchSubjects()
      .then((list) => setSubjects(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedSubject || !isAuthenticated) {
      setTopics([]);
      return;
    }
    let active = true;
    fetchSubjectTopics(selectedSubject)
      .then((list) => {
        if (!active) return;
        setTopics(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setTopics([]);
      });
    return () => {
      active = false;
    };
  }, [selectedSubject, isAuthenticated]);

  const loadQuestions = useCallback(async () => {
    if (!isAuthenticated || !selectedSubject) return;
    setLoadingQuestions(true);
    setErrorMessage('');
    try {
      const data = await fetchMcqQuestions({
        subjectSlug: selectedSubject,
        topicSlug: selectedTopic || undefined,
        difficulty,
        page: 0,
        size: 50,
      });
      setQuestions(Array.isArray(data?.items) ? data.items : []);
    } catch (error) {
      setQuestions([]);
      setErrorMessage(error.message || 'Could not load MCQ questions.');
    } finally {
      setLoadingQuestions(false);
    }
  }, [isAuthenticated, selectedSubject, selectedTopic, difficulty]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const loadHistory = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingHistory(true);
    setErrorMessage('');
    try {
      const data = await fetchMcqAttemptHistory();
      setHistory(Array.isArray(data) ? data : []);
    } catch (error) {
      setErrorMessage(error.message || 'Could not load attempt history.');
    } finally {
      setLoadingHistory(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (activeView === 'history') {
      void loadHistory();
    }
  }, [activeView, loadHistory]);

  const syncQuery = (nextSubject, nextTopic, nextDifficulty) => {
    const next = {};
    if (!routeSlug && nextSubject) next.subjectSlug = nextSubject;
    if (nextTopic) next.topicSlug = nextTopic;
    if (nextDifficulty && nextDifficulty !== 'ALL') next.difficulty = nextDifficulty;
    setSearchParams(next, { replace: true });
  };

  const handleSubjectChange = (nextSubject) => {
    setSelectedSubject(nextSubject);
    setSelectedTopic('');
    syncQuery(nextSubject, '', difficulty);
  };

  const handleTopicChange = (nextTopic) => {
    setSelectedTopic(nextTopic);
    syncQuery(selectedSubject, nextTopic, difficulty);
  };

  const handleDifficultyChange = (nextDifficulty) => {
    setDifficulty(nextDifficulty);
    syncQuery(selectedSubject, selectedTopic, nextDifficulty);
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#E6E0D6] bg-white p-8 text-center">
        <ListChecks className="mx-auto h-8 w-8 text-[#D95D24]" aria-hidden="true" />
        <h1 className="mt-3 font-display text-2xl font-bold text-[#18181B]">MCQ Practice</h1>
        <p className="mt-2 text-sm text-[#57534E]">
          Sign in to answer topic-wise MCQs, review explanations after submission, and earn XP.
        </p>
        <Link
          to="/auth"
          state={{ from: routeSlug ? `/subjects/${routeSlug}/mcq` : '/practice/mcq' }}
          className="mt-5 inline-flex min-h-[42px] items-center rounded-lg bg-[#D95D24] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C2410C]"
        >
          Sign In to Continue
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={selectedSubject ? `/subjects/${encodeURIComponent(selectedSubject)}` : '/home'}
            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#D95D24]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Subject</span>
          </Link>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#18181B] sm:text-3xl">
            MCQ Practice
          </h1>
          <p className="mt-1 text-xs text-[#57534E]">
            Select your answers, navigate freely, and submit once for your score, XP, and explanations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMessage('');
            setActiveView((prev) => (prev === 'history' ? 'quiz' : 'history'));
          }}
          className={[
            'inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors',
            activeView === 'history'
              ? 'border-[#D95D24] bg-[#D95D24] text-white'
              : 'border-[#E6E0D6] bg-white text-[#18181B] hover:border-[#D95D24] hover:text-[#D95D24]',
          ].join(' ')}
        >
          {activeView === 'history' ? (
            <>
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to MCQ Practice</span>
            </>
          ) : (
            <>
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quiz History</span>
            </>
          )}
        </button>
      </div>

      {/* Filters */}
      {activeView !== 'history' && (
        <section className="grid gap-3 rounded-2xl border border-[#E6E0D6] bg-white p-4 sm:grid-cols-3">
          <label htmlFor="mcq-subject" className="space-y-1">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#57534E]">
              Subject
            </span>
            <select
              id="mcq-subject"
              name="subject"
              value={selectedSubject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] py-2 pr-8 pl-3 text-xs font-medium text-[#18181B] focus:border-[#D95D24] focus:outline-none"
            >
              {subjects.map((sub) => (
                <option key={sub.slug} value={sub.slug}>
                  {sub.name}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="mcq-topic" className="space-y-1">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#57534E]">
              Topic
            </span>
            <select
              id="mcq-topic"
              name="topic"
              value={selectedTopic}
              onChange={(e) => handleTopicChange(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] py-2 pr-8 pl-3 text-xs font-medium text-[#18181B] focus:border-[#D95D24] focus:outline-none"
            >
              <option value="">All Topics</option>
              {topics.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.name} ({t.mcqQuestionCount})
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="mcq-difficulty" className="space-y-1">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#57534E]">
              Difficulty
            </span>
            <select
              id="mcq-difficulty"
              name="difficulty"
              value={difficulty}
              onChange={(e) => handleDifficultyChange(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] py-2 pr-8 pl-3 text-xs font-medium text-[#18181B] focus:border-[#D95D24] focus:outline-none"
            >
              {MCQ_DIFFICULTY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'ALL' ? 'All Difficulties' : opt}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}

      {errorMessage && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* UNIFIED MCQ PRACTICE EXPERIENCE */}
      {activeView === 'quiz' && (
        <McqQuizPanel
          key={`${selectedSubject}:${selectedTopic}:${difficulty}`}
          selectedSubject={selectedSubject}
          selectedTopic={selectedTopic}
          questions={questions}
          loadingQuestions={loadingQuestions}
          onError={(msg) => setErrorMessage(msg)}
          onClearError={() => setErrorMessage('')}
          onViewHistory={() => {
            setErrorMessage('');
            setActiveView('history');
          }}
          onXpUpdated={() => void refreshUser()}
          onReloadQuestions={() => void loadQuestions()}
        />
      )}

      {/* QUIZ HISTORY */}
      {activeView === 'history' && (
        <section className="rounded-2xl border border-[#E6E0D6] bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#18181B]">Your Quiz History</h2>
            <button
              type="button"
              onClick={loadHistory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#18181B]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
          {loadingHistory ? (
            <div className="flex items-center justify-center py-8 text-xs text-[#57534E]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
              Loading history...
            </div>
          ) : history.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#57534E]">
              No MCQ attempts recorded yet. Switch back to MCQ Practice above to start a quiz.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6E0D6] font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                    <th className="py-2 pr-3">Subject</th>
                    <th className="px-2 py-2">Topic</th>
                    <th className="px-2 py-2">Score</th>
                    <th className="px-2 py-2">XP</th>
                    <th className="py-2 pl-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E0D6]">
                  {history.map((item) => (
                    <tr key={item.attemptId}>
                      <td className="py-3 pr-3 font-medium text-[#18181B]">{item.subjectName}</td>
                      <td className="px-2 py-3 text-[#57534E]">{item.topicName || 'Mixed'}</td>
                      <td className="px-2 py-3 font-mono tabular-nums">
                        {item.correctCount}/{item.totalQuestions} ({formatScorePercent(item.scorePercent)})
                      </td>
                      <td className="px-2 py-3 font-mono font-semibold text-[#D95D24]">
                        {item.xpAwarded > 0 ? `+${item.xpAwarded}` : '0'}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            item.submitted
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {item.submitted ? 'Submitted' : 'In Progress'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
