import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  ListChecks,
  Loader2,
  RotateCcw,
  Send,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  createMcqAttempt,
  fetchMcqAttemptDetail,
  submitMcqAttempt,
} from '../../services/learningService';
import {
  formatScorePercent,
  getDifficultyPillClass,
  getMcqOptionsList,
} from '../../utils/learningUtils';
import {
  buildQuizSubmitPayload,
  clearQuizAnswer,
  clearQuizDraft,
  computeQuizResultBreakdown,
  createQuizSession,
  createQuizSubmitGuard,
  getQuizProgress,
  loadActiveQuizAttemptId,
  loadQuizDraft,
  navigateQuizQuestion,
  nextQuizQuestion,
  previousQuizQuestion,
  saveQuizDraft,
  selectQuizAnswer,
} from '../../utils/quizSessionUtils';

export default function McqQuizPanel({
  selectedSubject,
  selectedTopic,
  questions,
  loadingQuestions,
  onError,
  onClearError,
  onViewHistory,
  onXpUpdated,
  onReloadQuestions,
}) {
  const [session, setSession] = useState(null);
  const [quizResult, setQuizResult] = useState(null);
  const [startingQuiz, setStartingQuiz] = useState(false);
  const [restoringQuiz, setRestoringQuiz] = useState(() =>
    Boolean(selectedSubject && loadActiveQuizAttemptId(selectedSubject)),
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const submitGuardRef = useRef(createQuizSubmitGuard());

  // Restore any active in-progress attempt for this subject after a page refresh.
  useEffect(() => {
    if (!selectedSubject || session || quizResult) return;
    const savedAttemptId = loadActiveQuizAttemptId(selectedSubject);
    if (!savedAttemptId) return;

    let active = true;
    fetchMcqAttemptDetail(savedAttemptId)
      .then((detail) => {
        if (!active || !detail) return;
        if (detail.submitted) {
          clearQuizDraft(savedAttemptId, selectedSubject);
          setQuizResult(detail);
          return;
        }
        const draft = loadQuizDraft(savedAttemptId);
        submitGuardRef.current = createQuizSubmitGuard();
        setSession(
          createQuizSession({
            attemptId: detail.attemptId,
            subjectSlug: detail.subjectSlug || selectedSubject,
            subjectName: detail.subjectName || '',
            topicSlug: detail.topicSlug || null,
            topicName: detail.topicName || null,
            startedAt: detail.startedAt || null,
            questions: detail.questions || [],
            selections: draft?.selections || {},
            currentIndex: draft?.currentIndex || 0,
            submitted: false,
          }),
        );
      })
      .catch((error) => {
        if (!active) return;
        if (error?.status === 404) {
          clearQuizDraft(savedAttemptId, selectedSubject);
        }
      })
      .finally(() => {
        if (active) setRestoringQuiz(false);
      });

    return () => {
      active = false;
    };
  }, [selectedSubject, session, quizResult]);

  // Persist active selections and current question index on every change (keyed by attemptId).
  useEffect(() => {
    if (session && !session.submitted) {
      saveQuizDraft(session);
    }
  }, [session]);

  // Close confirmation dialog with Escape when not actively submitting.
  useEffect(() => {
    if (!confirmOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !submittingQuiz) {
        setConfirmOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmOpen, submittingQuiz]);

  const handleStartQuiz = async () => {
    if (questions.length === 0 || startingQuiz) return;
    setStartingQuiz(true);
    onClearError();
    setQuizResult(null);
    setConfirmOpen(false);
    try {
      const subset = questions.slice(0, 10);
      const attempt = await createMcqAttempt({
        subjectSlug: selectedSubject,
        topicSlug: selectedTopic || undefined,
        questionIds: subset.map((q) => q.id),
      });
      submitGuardRef.current = createQuizSubmitGuard();
      const nextSession = createQuizSession({
        attemptId: attempt.attemptId,
        subjectSlug: attempt.subjectSlug || selectedSubject,
        subjectName: attempt.subjectName || '',
        topicSlug: attempt.topicSlug || null,
        topicName: attempt.topicName || null,
        startedAt: attempt.startedAt || null,
        questions: attempt.questions || [],
        selections: {},
        currentIndex: 0,
        submitted: false,
      });
      setSession(nextSession);
      saveQuizDraft(nextSession);
    } catch (error) {
      onError(error.message || 'Could not start quiz.');
    } finally {
      setStartingQuiz(false);
    }
  };

  const handleSelectOption = (questionId, optionKey) => {
    if (!session || session.submitted || submittingQuiz) return;
    onClearError();
    setSession((prev) => selectQuizAnswer(prev, questionId, optionKey));
  };

  const handleClearSelection = (questionId) => {
    if (!session || session.submitted || submittingQuiz) return;
    setSession((prev) => clearQuizAnswer(prev, questionId));
  };

  const handleNavigate = (targetIndex) => {
    if (!session || submittingQuiz) return;
    setSession((prev) => navigateQuizQuestion(prev, targetIndex));
  };

  const handleOpenConfirm = () => {
    if (!session || session.submitted || submitGuardRef.current.isLocked()) return;
    onClearError();
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    if (!session || session.submitted) return;
    const answers = buildQuizSubmitPayload(session);
    if (answers.length === 0) {
      setConfirmOpen(false);
      onError('Select an answer for at least one question before submitting the quiz.');
      return;
    }
    if (!submitGuardRef.current.tryAcquire()) {
      return;
    }

    setSubmittingQuiz(true);
    onClearError();
    try {
      const result = await submitMcqAttempt(session.attemptId, answers);
      submitGuardRef.current.markSucceeded();
      clearQuizDraft(session.attemptId, session.subjectSlug || selectedSubject);
      setSession((prev) => (prev ? { ...prev, submitted: true } : prev));
      setQuizResult(result);
      setConfirmOpen(false);
      onXpUpdated();
    } catch (error) {
      submitGuardRef.current.markFailed();
      setConfirmOpen(false);
      onError(
        error.message
          ? `${error.message} Your saved answers are still preserved.`
          : 'Could not submit quiz. Your saved answers are still preserved.',
      );
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const handleStartAnother = () => {
    if (session?.attemptId) {
      clearQuizDraft(session.attemptId, session.subjectSlug || selectedSubject);
    }
    submitGuardRef.current = createQuizSubmitGuard();
    setQuizResult(null);
    setSession(null);
    setConfirmOpen(false);
    onReloadQuestions();
  };

  // RESULTS SCREEN — rendered strictly after successful final submission.
  if (quizResult) {
    const breakdown = computeQuizResultBreakdown(quizResult);
    return (
      <section className="space-y-6 rounded-2xl border border-[#E6E0D6] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E0D6] pb-5">
          <div className="flex items-center gap-3">
            <Award className="h-8 w-8 text-[#D95D24]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl font-bold text-[#18181B]">Quiz Results</h2>
              <p className="text-xs text-[#57534E]">
                {quizResult.subjectName}
                {quizResult.topicName ? ` · ${quizResult.topicName}` : ''}
                {quizResult.attemptId ? ` · Attempt #${quizResult.attemptId}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onViewHistory}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#FAF7F2]"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View Quiz History</span>
            </button>
            <button
              type="button"
              onClick={handleStartAnother}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Start Another Quiz</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Total Questions', value: breakdown.totalQuestions, tone: 'text-[#18181B]' },
            { label: 'Correct', value: breakdown.correctCount, tone: 'text-emerald-700' },
            { label: 'Incorrect', value: breakdown.incorrectCount, tone: 'text-rose-700' },
            { label: 'Unanswered', value: breakdown.unansweredCount, tone: 'text-amber-700' },
            { label: 'Accuracy', value: formatScorePercent(breakdown.scorePercent), tone: 'text-[#18181B]' },
            { label: 'XP Awarded', value: `+${breakdown.xpAwarded}`, tone: 'text-[#D95D24]' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-[#E6E0D6] bg-[#FAF7F2] p-3 text-center">
              <p className={`font-mono text-xl font-bold tabular-nums ${stat.tone}`}>
                {stat.value}
              </p>
              <p className="text-[11px] text-[#57534E]">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#18181B]">Question-Wise Review</h3>
          {(quizResult.results || []).map((item, idx) => {
            const isUnanswered = !item.selectedOption;
            const tone = item.correct
              ? 'border-emerald-200 bg-emerald-50/60'
              : isUnanswered
                ? 'border-amber-200 bg-amber-50/60'
                : 'border-rose-200 bg-rose-50/60';
            return (
              <div key={item.questionId} className={`space-y-2 rounded-xl border p-4 text-xs ${tone}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold leading-relaxed text-[#18181B]">
                    {idx + 1}. {item.questionText}
                  </p>
                  {item.correct ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : isUnanswered ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                  )}
                </div>
                <p className="text-[#57534E]">
                  Your answer:{' '}
                  <strong className="text-[#18181B]">
                    {item.selectedOption || 'Unanswered'}
                  </strong>{' '}
                  · Correct answer:{' '}
                  <strong className="text-emerald-800">{item.correctOption}</strong>
                </p>
                {item.explanation && (
                  <p className="leading-relaxed text-[#57534E]">{item.explanation}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (restoringQuiz) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-[#E6E0D6] bg-white p-12 text-xs text-[#57534E]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
        Restoring your active quiz session...
      </div>
    );
  }

  // START SCREEN
  if (!session || session.submitted) {
    return (
      <section className="space-y-4 rounded-2xl border border-[#E6E0D6] bg-white p-8 text-center">
        <ListChecks className="mx-auto h-9 w-9 text-[#D95D24]" aria-hidden="true" />
        <h2 className="font-display text-xl font-bold text-[#18181B]">Ready to Start?</h2>
        <p className="mx-auto max-w-lg text-xs leading-relaxed text-[#57534E]">
          {questions.length > 0
            ? `Answer up to ${Math.min(10, questions.length)} published question${questions.length === 1 ? '' : 's'} matching your selected filters. Your selections are saved as you navigate between questions, and answers are evaluated strictly after you confirm final submission.`
            : 'No published MCQs match this filter yet. Change subject, topic, or difficulty to start a quiz.'}
        </p>
        <button
          type="button"
          disabled={questions.length === 0 || startingQuiz || loadingQuestions}
          onClick={handleStartQuiz}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#D95D24] px-6 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
        >
          {startingQuiz && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>Start Quiz</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>
    );
  }

  // ACTIVE EXAMINATION VIEW
  const progress = getQuizProgress(session);
  const currentQuestion = session.questions[progress.currentIndex] || null;
  const currentSelectedOption = currentQuestion
    ? session.selections[String(currentQuestion.id)] || ''
    : '';

  return (
    <div className="space-y-4">
      {/* Persistent Examination Header */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E0D6] bg-white p-4">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
              Attempt #{session.attemptId}
            </p>
            <p className="font-display text-sm font-bold text-[#18181B]">
              Question {progress.currentNumber} of {progress.totalQuestions}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold">
            <span className="rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1 text-[#18181B]">
              Total: {progress.totalQuestions}
            </span>
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-800">
              Answered: {progress.answeredCount}
            </span>
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-800">
              Unanswered: {progress.unansweredCount}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={submittingQuiz}
          onClick={handleOpenConfirm}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Submit Quiz</span>
        </button>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        {/* Question Area */}
        <section className="space-y-5 rounded-2xl border border-[#E6E0D6] bg-white p-6">
          {currentQuestion && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#57534E]">
                    Question {progress.currentNumber} of {progress.totalQuestions}
                  </span>
                  {currentQuestion.topicName && (
                    <span className="rounded-full border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-0.5 text-[11px] font-medium text-[#57534E]">
                      {currentQuestion.topicName}
                    </span>
                  )}
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${getDifficultyPillClass(currentQuestion.difficulty)}`}
                  >
                    {currentQuestion.difficulty}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#D95D24]">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  {currentQuestion.xpReward} XP
                </span>
              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-[#EFEAE2]">
                <div
                  className="h-full bg-[#D95D24] transition-all"
                  style={{
                    width: `${progress.totalQuestions > 0 ? (progress.answeredCount / progress.totalQuestions) * 100 : 0}%`,
                  }}
                />
              </div>

              <h2 className="text-base font-semibold leading-relaxed text-[#18181B]">
                {currentQuestion.questionText}
              </h2>

              <div className="space-y-2.5" role="radiogroup" aria-label="Quiz answer options">
                {getMcqOptionsList(currentQuestion).map(({ key, text }) => {
                  const isSelected = currentSelectedOption === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={submittingQuiz}
                      onClick={() => handleSelectOption(currentQuestion.id, key)}
                      className={[
                        'flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-colors disabled:opacity-60',
                        isSelected
                          ? 'border-[#D95D24] bg-[#FFF5EF] text-[#18181B]'
                          : 'border-[#E6E0D6] bg-[#FAF7F2] hover:border-[#D95D24]/60',
                      ].join(' ')}
                    >
                      <span
                        className={[
                          'mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold',
                          isSelected
                            ? 'border-[#D95D24] bg-[#D95D24] text-white'
                            : 'border-current/25 bg-white text-[#18181B]',
                        ].join(' ')}
                      >
                        {key}
                      </span>
                      <span className="leading-relaxed">{text}</span>
                    </button>
                  );
                })}
              </div>

              {currentSelectedOption && (
                <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                  <span>
                    Saved selection: <strong className="text-[#18181B]">Option {currentSelectedOption}</strong> (not yet submitted)
                  </span>
                  <button
                    type="button"
                    disabled={submittingQuiz}
                    onClick={() => handleClearSelection(currentQuestion.id)}
                    className="font-medium text-[#57534E] underline hover:text-[#18181B]"
                  >
                    Clear selection
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E0D6] pt-4">
                <button
                  type="button"
                  disabled={progress.isFirst || submittingQuiz}
                  onClick={() => setSession((prev) => previousQuizQuestion(prev))}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#FAF7F2] disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                {!progress.isLast ? (
                  <button
                    type="button"
                    disabled={submittingQuiz}
                    onClick={() => setSession((prev) => nextQuizQuestion(prev))}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#18181B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#27272A] disabled:opacity-50"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submittingQuiz}
                    onClick={handleOpenConfirm}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D95D24] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Submit Quiz</span>
                  </button>
                )}
              </div>
            </>
          )}
        </section>

        {/* Question Navigation Grid */}
        <aside className="space-y-4 rounded-2xl border border-[#E6E0D6] bg-white p-4">
          <div>
            <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
              Question Palette
            </h3>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {progress.items.map((item) => {
                let btnClass = 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E] hover:border-[#D95D24]/60';
                if (item.isCurrent) {
                  btnClass = 'border-[#D95D24] bg-[#D95D24] text-white ring-2 ring-[#D95D24]/25';
                } else if (item.answered) {
                  btnClass = 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-emerald-400';
                }
                return (
                  <button
                    key={item.questionId}
                    type="button"
                    disabled={submittingQuiz}
                    onClick={() => handleNavigate(item.index)}
                    aria-label={`Question ${item.number}${item.answered ? ', answered' : ', unanswered'}${item.isCurrent ? ', current' : ''}`}
                    className={`flex h-9 w-full items-center justify-center rounded-lg border font-mono text-xs font-bold transition-colors disabled:opacity-60 ${btnClass}`}
                  >
                    {item.number}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 border-t border-[#E6E0D6] pt-3 text-[11px] text-[#57534E]">
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded border border-[#D95D24] bg-[#D95D24]" />
              <span>Current ({progress.currentNumber})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded border border-emerald-300 bg-emerald-50" />
              <span>Answered ({progress.answeredCount})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded border border-[#E6E0D6] bg-[#FAF7F2]" />
              <span>Unanswered ({progress.unansweredCount})</span>
            </div>
          </div>

          <button
            type="button"
            disabled={submittingQuiz}
            onClick={handleOpenConfirm}
            className="w-full min-h-[40px] rounded-lg border border-[#D95D24] bg-[#FFF5EF] px-4 py-2 text-xs font-semibold text-[#D95D24] hover:bg-[#D95D24] hover:text-white transition-colors disabled:opacity-50"
          >
            Finish & Submit Quiz
          </button>
        </aside>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quiz-submit-confirm-title"
        >
          <div className="w-full max-w-md space-y-5 rounded-2xl border border-[#E6E0D6] bg-white p-6 shadow-xl">
            <div className="space-y-1">
              <h2
                id="quiz-submit-confirm-title"
                className="font-display text-lg font-bold text-[#18181B]"
              >
                Submit Quiz?
              </h2>
              <p className="text-xs leading-relaxed text-[#57534E]">
                Once submitted, your answers cannot be changed. The server will evaluate your attempt and reveal explanations.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-[#E6E0D6] bg-[#FAF7F2] p-3">
                <p className="font-mono text-lg font-bold tabular-nums text-[#18181B]">
                  {progress.totalQuestions}
                </p>
                <p className="text-[11px] text-[#57534E]">Total</p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="font-mono text-lg font-bold tabular-nums text-emerald-800">
                  {progress.answeredCount}
                </p>
                <p className="text-[11px] text-emerald-800">Answered</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="font-mono text-lg font-bold tabular-nums text-amber-800">
                  {progress.unansweredCount}
                </p>
                <p className="text-[11px] text-amber-800">Unanswered</p>
              </div>
            </div>

            {progress.unansweredCount > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  You have {progress.unansweredCount} unanswered question
                  {progress.unansweredCount === 1 ? '' : 's'}. Unanswered questions are marked incorrect on submission.
                </span>
              </div>
            )}

            {progress.answeredCount === 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                Please answer at least one question before submitting the quiz.
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                disabled={submittingQuiz}
                onClick={() => setConfirmOpen(false)}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#FAF7F2] disabled:opacity-50"
              >
                Return to Quiz
              </button>
              <button
                type="button"
                disabled={submittingQuiz || progress.answeredCount === 0}
                onClick={handleConfirmSubmit}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D95D24] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
              >
                {submittingQuiz && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>{submittingQuiz ? 'Submitting...' : 'Confirm & Submit'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
