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
 * Fetches published problems for a subject slug with optional difficulty filter:
 * GET /api/subjects/{slug}/problems(?difficulty=EASY|MEDIUM|HARD)
 */
export async function fetchSubjectProblems(slug, difficulty = 'ALL') {
  const normalizedDifficulty = normalizeDifficultyFilter(difficulty);
  const params =
    normalizedDifficulty !== 'ALL' ? { difficulty: normalizedDifficulty } : undefined;

  try {
    const response = await apiClient.get(
      `/api/subjects/${encodeURIComponent(slug)}/problems`,
      { params },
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
