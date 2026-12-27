import apiClient from './api';
import { extractLearningApiError } from '../utils/learningUtils';

function wrapError(error, fallback) {
  const err = new Error(extractLearningApiError(error, fallback));
  err.status = error?.response?.status ?? null;
  return err;
}

export async function fetchSubjectTopics(subjectSlug) {
  try {
    const response = await apiClient.get(`/api/subjects/${encodeURIComponent(subjectSlug)}/topics`);
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    throw wrapError(error, 'Failed to load topics for this subject.');
  }
}

export async function fetchTopicBySlug(topicSlug, subjectSlug) {
  try {
    const params = subjectSlug ? { subjectSlug } : undefined;
    const response = await apiClient.get(`/api/topics/${encodeURIComponent(topicSlug)}`, { params });
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Failed to load topic details.');
  }
}

export async function fetchMcqQuestions({ subjectSlug, topicSlug, difficulty, page = 0, size = 20 } = {}) {
  const params = { page, size };
  if (subjectSlug) params.subjectSlug = subjectSlug;
  if (topicSlug) params.topicSlug = topicSlug;
  if (difficulty && difficulty !== 'ALL') params.difficulty = difficulty;
  try {
    const response = await apiClient.get('/api/mcq/questions', { params });
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Failed to load MCQ questions.');
  }
}

export async function fetchMcqQuestion(questionId) {
  try {
    const response = await apiClient.get(`/api/mcq/questions/${encodeURIComponent(questionId)}`);
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Failed to load MCQ question.');
  }
}

export async function submitMcqAnswer(questionId, selectedOption) {
  try {
    const response = await apiClient.post(
      `/api/mcq/questions/${encodeURIComponent(questionId)}/submit`,
      { selectedOption },
    );
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Could not submit answer.');
  }
}

export async function createMcqAttempt({ subjectSlug, topicSlug, questionIds }) {
  try {
    const payload = { subjectSlug, questionIds };
    if (topicSlug) payload.topicSlug = topicSlug;
    const response = await apiClient.post('/api/mcq/attempts', payload);
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Could not start quiz attempt.');
  }
}

export async function submitMcqAttempt(attemptId, answers) {
  try {
    const response = await apiClient.post(
      `/api/mcq/attempts/${encodeURIComponent(attemptId)}/submit`,
      { answers },
    );
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Could not submit quiz attempt.');
  }
}

export async function fetchMcqAttemptHistory() {
  try {
    const response = await apiClient.get('/api/mcq/attempts/history');
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    throw wrapError(error, 'Failed to load MCQ attempt history.');
  }
}

export async function fetchMcqAttemptDetail(attemptId) {
  try {
    const response = await apiClient.get(`/api/mcq/attempts/${encodeURIComponent(attemptId)}`);
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Failed to load quiz attempt details.');
  }
}
