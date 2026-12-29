import apiClient from './api';
import {
  extractCatalogErrorMessage,
  normalizeDifficultyFilter,
} from '../utils/catalogUtils';

/**
 * Fetches all active subjects sorted by displayOrder ascending, then name ascending:
 * GET /api/subjects
 */
export async function fetchSubjects() {
  try {
    const response = await apiClient.get('/api/subjects');
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    const wrapped = new Error(
      extractCatalogErrorMessage(error, 'Failed to load subjects from CodeArena.'),
    );
    wrapped.status = error?.response?.status ?? null;
    throw wrapped;
  }
}

/**
 * Fetches published problems for a subject slug with optional difficulty, topicSlug, prep,
 * interview pattern, BEU semester, and BEU subject code filters:
 * GET /api/subjects/{slug}/problems
 */
export async function fetchSubjectProblems(
  slug,
  difficulty = 'ALL',
  topicSlug = '',
  prep = 'ALL',
  { pattern = '', semester = '', subjectCode = '', unit = '' } = {},
) {
  const normalizedDifficulty = normalizeDifficultyFilter(difficulty);
  const params = {};
  if (normalizedDifficulty !== 'ALL') {
    params.difficulty = normalizedDifficulty;
  }
  if (topicSlug && String(topicSlug).trim()) {
    params.topicSlug = String(topicSlug).trim();
  }
  if (prep && String(prep).trim() && String(prep).trim().toUpperCase() !== 'ALL') {
    params.prep = String(prep).trim().toUpperCase();
  }
  if (pattern && String(pattern).trim()) {
    params.pattern = String(pattern).trim();
  }
  if (semester && String(semester).trim()) {
    params.semester = String(semester).trim();
  }
  if (subjectCode && String(subjectCode).trim()) {
    params.subjectCode = String(subjectCode).trim();
  }
  if (unit && String(unit).trim()) {
    params.unit = String(unit).trim();
  }

  try {
    const response = await apiClient.get(
      `/api/subjects/${encodeURIComponent(slug)}/problems`,
      { params: Object.keys(params).length > 0 ? params : undefined },
    );
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    const wrapped = new Error(
      extractCatalogErrorMessage(error, 'Failed to load problems for this subject.'),
    );
    wrapped.status = error?.response?.status ?? null;
    throw wrapped;
  }
}
