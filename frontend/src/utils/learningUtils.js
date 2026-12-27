/**
 * Pure utilities for Topics, MCQ Practice, Quiz Mode, and Admin Topic/MCQ validation.
 * Never evaluates answers or calculates authoritative XP client-side.
 */

export const MCQ_OPTION_KEYS = ['A', 'B', 'C', 'D'];
export const MCQ_DIFFICULTY_OPTIONS = ['ALL', 'EASY', 'MEDIUM', 'HARD'];

export function getMcqOptionsList(question) {
  if (!question || typeof question !== 'object') {
    return [];
  }
  return [
    { key: 'A', text: question.optionA ?? '' },
    { key: 'B', text: question.optionB ?? '' },
    { key: 'C', text: question.optionC ?? '' },
    { key: 'D', text: question.optionD ?? '' },
  ];
}

export function getDifficultyPillClass(difficulty) {
  switch (String(difficulty || '').toUpperCase()) {
    case 'EASY':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'MEDIUM':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'HARD':
      return 'border-rose-200 bg-rose-50 text-rose-800';
    default:
      return 'border-[#E6E0D6] bg-[#FAF7F2] text-[#57534E]';
  }
}

export function formatScorePercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return '0%';
  }
  return Number.isInteger(num) ? `${num}%` : `${num.toFixed(1)}%`;
}

export function validateAdminTopicForm(form) {
  const errors = {};
  if (!form?.subjectId) {
    errors.subjectId = 'Please select a subject.';
  }
  const name = String(form?.name || '').trim();
  if (name.length < 2 || name.length > 120) {
    errors.name = 'Topic name must be between 2 and 120 characters.';
  }
  const slug = String(form?.slug || '').trim().toLowerCase();
  if (slug.length < 2 || slug.length > 120 || !/^[a-z0-9-]+$/.test(slug)) {
    errors.slug = 'Slug must be 2–120 lowercase letters, numbers, or hyphens.';
  }
  const order = Number(form?.displayOrder ?? 0);
  if (!Number.isInteger(order) || order < 0) {
    errors.displayOrder = 'Display order must be a non-negative integer.';
  }
  return errors;
}

export function validateAdminMcqForm(form) {
  const errors = {};
  if (!form?.subjectId) {
    errors.subjectId = 'Please select a subject.';
  }
  if (!['EASY', 'MEDIUM', 'HARD'].includes(String(form?.difficulty || '').toUpperCase())) {
    errors.difficulty = 'Select a valid difficulty (EASY, MEDIUM, HARD).';
  }
  if (!String(form?.questionText || '').trim()) {
    errors.questionText = 'Question text is required.';
  }
  for (const key of MCQ_OPTION_KEYS) {
    const field = `option${key}`;
    if (!String(form?.[field] || '').trim()) {
      errors[field] = `Option ${key} is required.`;
    }
  }
  if (!MCQ_OPTION_KEYS.includes(String(form?.correctOption || '').toUpperCase())) {
    errors.correctOption = 'Select the correct option (A, B, C, or D).';
  }
  const xp = Number(form?.xpReward);
  if (!Number.isInteger(xp) || xp < 1 || xp > 500) {
    errors.xpReward = 'XP reward must be a whole number between 1 and 500.';
  }
  const order = Number(form?.displayOrder ?? 0);
  if (!Number.isInteger(order) || order < 0) {
    errors.displayOrder = 'Display order must be zero or positive.';
  }
  if (Boolean(form?.published) && !String(form?.explanation || '').trim()) {
    errors.explanation = 'Explanation is required before publishing an MCQ question.';
  }
  return errors;
}

export function extractLearningApiError(error, fallback = 'Request could not be completed.') {
  const status = error?.response?.status ?? null;
  const serverMessage = error?.response?.data?.message;
  if (status === 401) {
    return 'Please sign in to access topics and MCQ practice.';
  }
  if (status === 403) {
    return 'You do not have permission to perform this action.';
  }
  if (status === 409) {
    return serverMessage || 'This action conflicts with an existing record or submission.';
  }
  if (serverMessage && typeof serverMessage === 'string' && serverMessage.trim()) {
    return serverMessage.trim();
  }
  if (!error?.response) {
    return 'Could not connect to CodeArena right now. Please check your connection and try again.';
  }
  return fallback;
}
