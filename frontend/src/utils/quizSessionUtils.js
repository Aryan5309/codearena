/**
 * Pure state, navigation, persistence, and submission helpers for examination-style MCQ Quiz Mode.
 * Never evaluates answers or reveals correctness/explanations prior to final backend submission.
 */

const ACTIVE_ATTEMPT_PREFIX = 'codearena:mcq-quiz-active:';
const ATTEMPT_DRAFT_PREFIX = 'codearena:mcq-quiz-draft:';

function toKey(questionId) {
  return String(questionId);
}

function getSafeStorage(storage) {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.sessionStorage) {
    return window.sessionStorage;
  }
  return null;
}

export function createQuizSession({
  attemptId,
  subjectSlug = '',
  subjectName = '',
  topicSlug = null,
  topicName = null,
  startedAt = null,
  questions = [],
  selections = {},
  currentIndex = 0,
  submitted = false,
}) {
  const safeQuestions = Array.isArray(questions) ? questions : [];
  const validIds = new Set(safeQuestions.map((q) => toKey(q.id)));
  const cleanSelections = {};

  if (selections && typeof selections === 'object') {
    for (const [id, option] of Object.entries(selections)) {
      const normalized = String(option || '').trim().toUpperCase();
      if (validIds.has(toKey(id)) && ['A', 'B', 'C', 'D'].includes(normalized)) {
        cleanSelections[toKey(id)] = normalized;
      }
    }
  }

  const maxIndex = Math.max(0, safeQuestions.length - 1);
  const clampedIndex = Math.min(Math.max(0, Number(currentIndex) || 0), maxIndex);

  return {
    attemptId,
    subjectSlug,
    subjectName,
    topicSlug,
    topicName,
    startedAt,
    questions: safeQuestions,
    selections: cleanSelections,
    currentIndex: clampedIndex,
    submitted: Boolean(submitted),
  };
}

export function selectQuizAnswer(session, questionId, option) {
  if (!session || session.submitted || !Array.isArray(session.questions)) {
    return session;
  }
  const key = toKey(questionId);
  const exists = session.questions.some((q) => toKey(q.id) === key);
  if (!exists) {
    return session;
  }
  const normalized = String(option || '').trim().toUpperCase();
  if (!['A', 'B', 'C', 'D'].includes(normalized)) {
    return session;
  }
  return {
    ...session,
    selections: {
      ...session.selections,
      [key]: normalized,
    },
  };
}

export function clearQuizAnswer(session, questionId) {
  if (!session || session.submitted) {
    return session;
  }
  const key = toKey(questionId);
  if (!(key in session.selections)) {
    return session;
  }
  const nextSelections = { ...session.selections };
  delete nextSelections[key];
  return {
    ...session,
    selections: nextSelections,
  };
}

export function navigateQuizQuestion(session, targetIndex) {
  if (!session || !Array.isArray(session.questions) || session.questions.length === 0) {
    return session;
  }
  const maxIndex = session.questions.length - 1;
  const nextIndex = Math.min(Math.max(0, Number(targetIndex) || 0), maxIndex);
  if (nextIndex === session.currentIndex) {
    return session;
  }
  return {
    ...session,
    currentIndex: nextIndex,
  };
}

export function nextQuizQuestion(session) {
  if (!session) return session;
  return navigateQuizQuestion(session, session.currentIndex + 1);
}

export function previousQuizQuestion(session) {
  if (!session) return session;
  return navigateQuizQuestion(session, session.currentIndex - 1);
}

export function getQuizProgress(session) {
  const questions = Array.isArray(session?.questions) ? session.questions : [];
  const selections = session?.selections || {};
  const totalQuestions = questions.length;
  const currentIndex = totalQuestions > 0
    ? Math.min(Math.max(0, Number(session?.currentIndex) || 0), totalQuestions - 1)
    : 0;

  let answeredCount = 0;
  const items = questions.map((question, index) => {
    const key = toKey(question.id);
    const selectedOption = selections[key] || null;
    const answered = Boolean(selectedOption);
    if (answered) answeredCount += 1;
    return {
      questionId: question.id,
      index,
      number: index + 1,
      answered,
      selectedOption,
      isCurrent: index === currentIndex,
    };
  });

  return {
    totalQuestions,
    answeredCount,
    unansweredCount: Math.max(0, totalQuestions - answeredCount),
    currentIndex,
    currentNumber: totalQuestions > 0 ? currentIndex + 1 : 0,
    isFirst: currentIndex <= 0,
    isLast: totalQuestions === 0 || currentIndex >= totalQuestions - 1,
    items,
  };
}

export function buildQuizSubmitPayload(session) {
  if (!session || !Array.isArray(session.questions)) {
    return [];
  }
  const selections = session.selections || {};
  const answers = [];
  for (const question of session.questions) {
    const option = selections[toKey(question.id)];
    if (option && ['A', 'B', 'C', 'D'].includes(option)) {
      answers.push({
        questionId: question.id,
        selectedOption: option,
      });
    }
  }
  return answers;
}

export function computeQuizResultBreakdown(quizResult) {
  const results = Array.isArray(quizResult?.results) ? quizResult.results : [];
  const totalQuestions = Number(quizResult?.totalQuestions ?? results.length) || 0;
  const correctCount = Number(quizResult?.correctCount ?? 0) || 0;
  const unansweredCount = results.length > 0
    ? results.filter((item) => !item?.selectedOption).length
    : Math.max(0, totalQuestions - (Number(quizResult?.correctCount ?? 0) + Number(quizResult?.incorrectCount ?? 0)));
  const incorrectCount = results.length > 0
    ? results.filter((item) => Boolean(item?.selectedOption) && !item?.correct).length
    : Math.max(0, Number(quizResult?.incorrectCount ?? 0) - unansweredCount);

  return {
    totalQuestions,
    correctCount,
    incorrectCount,
    unansweredCount,
    scorePercent: quizResult?.scorePercent ?? 0,
    xpAwarded: Number(quizResult?.xpAwarded ?? 0) || 0,
  };
}

export function createQuizSubmitGuard() {
  let inFlight = false;
  let completed = false;
  return {
    tryAcquire() {
      if (inFlight || completed) return false;
      inFlight = true;
      return true;
    },
    markSucceeded() {
      inFlight = false;
      completed = true;
    },
    markFailed() {
      inFlight = false;
    },
    isLocked() {
      return inFlight || completed;
    },
  };
}

export function saveQuizDraft(session, storage) {
  const target = getSafeStorage(storage);
  if (!target || !session?.attemptId) return;
  try {
    const payload = JSON.stringify({
      attemptId: session.attemptId,
      subjectSlug: session.subjectSlug || '',
      currentIndex: session.currentIndex || 0,
      selections: session.selections || {},
    });
    target.setItem(`${ATTEMPT_DRAFT_PREFIX}${session.attemptId}`, payload);
    if (session.subjectSlug) {
      target.setItem(`${ACTIVE_ATTEMPT_PREFIX}${session.subjectSlug}`, String(session.attemptId));
    }
  } catch {
    // Ignore storage quota or private-mode restrictions; active React state remains intact.
  }
}

export function loadQuizDraft(attemptId, storage) {
  const target = getSafeStorage(storage);
  if (!target || !attemptId) return null;
  try {
    const raw = target.getItem(`${ATTEMPT_DRAFT_PREFIX}${attemptId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || String(parsed.attemptId) !== String(attemptId)) {
      return null;
    }
    return {
      attemptId: parsed.attemptId,
      subjectSlug: parsed.subjectSlug || '',
      currentIndex: Number(parsed.currentIndex) || 0,
      selections: parsed.selections && typeof parsed.selections === 'object' ? parsed.selections : {},
    };
  } catch {
    return null;
  }
}

export function loadActiveQuizAttemptId(subjectSlug, storage) {
  const target = getSafeStorage(storage);
  if (!target || !subjectSlug) return null;
  try {
    const value = target.getItem(`${ACTIVE_ATTEMPT_PREFIX}${subjectSlug}`);
    if (!value) return null;
    const num = Number(value);
    return Number.isInteger(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function clearQuizDraft(attemptId, subjectSlug, storage) {
  const target = getSafeStorage(storage);
  if (!target) return;
  try {
    if (attemptId) {
      target.removeItem(`${ATTEMPT_DRAFT_PREFIX}${attemptId}`);
    }
    if (subjectSlug) {
      target.removeItem(`${ACTIVE_ATTEMPT_PREFIX}${subjectSlug}`);
    }
  } catch {
    // Ignore storage cleanup errors.
  }
}
