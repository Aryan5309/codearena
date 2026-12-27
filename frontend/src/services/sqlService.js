import apiClient from './api';
import { classifySqlApiError } from '../utils/sqlPracticeUtils';

function wrapError(error, fallback) {
  const info = classifySqlApiError(error, fallback);
  const err = new Error(info.message);
  err.status = info.status;
  err.unavailable = info.unavailable;
  return err;
}

/**
 * Fetches published SQL challenges via GET /api/sql/challenges.
 * Server-side filters: subjectSlug, topicSlug, difficulty, page, size.
 */
export async function fetchSqlChallenges({
  subjectSlug = 'dbms',
  topicSlug,
  difficulty,
  page = 0,
  size = 20,
} = {}) {
  const params = { page, size };
  if (subjectSlug) params.subjectSlug = subjectSlug;
  if (topicSlug) params.topicSlug = topicSlug;
  if (difficulty && difficulty !== 'ALL') params.difficulty = difficulty;
  try {
    const response = await apiClient.get('/api/sql/challenges', { params });
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Failed to load SQL challenges.');
  }
}

export async function fetchSqlChallengeDetail(slug) {
  try {
    const response = await apiClient.get(`/api/sql/challenges/${encodeURIComponent(slug)}`);
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Failed to load SQL challenge details.');
  }
}

export async function fetchSqlChallengeSubmissions(slug) {
  try {
    const response = await apiClient.get(`/api/sql/challenges/${encodeURIComponent(slug)}/submissions`);
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    throw wrapError(error, 'Failed to load submission history.');
  }
}

export async function fetchSqlProgress() {
  try {
    const response = await apiClient.get('/api/sql/progress');
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Failed to load SQL progress.');
  }
}

/**
 * Sends a real request to POST /api/sql/challenges/{slug}/run.
 * Never simulates results or awards XP; while SQL_RUNNER_ENABLED=false, backend returns HTTP 503.
 */
export async function runSqlQuery(slug, query) {
  try {
    const response = await apiClient.post(`/api/sql/challenges/${encodeURIComponent(slug)}/run`, { query });
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Could not run SQL query.');
  }
}

/**
 * Sends a real request to POST /api/sql/challenges/{slug}/submit.
 * Never simulates results or awards XP; while SQL_RUNNER_ENABLED=false, backend returns HTTP 503.
 */
export async function submitSqlQuery(slug, query) {
  try {
    const response = await apiClient.post(`/api/sql/challenges/${encodeURIComponent(slug)}/submit`, { query });
    return response.data;
  } catch (error) {
    throw wrapError(error, 'Could not submit SQL query.');
  }
}
