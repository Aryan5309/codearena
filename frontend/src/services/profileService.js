import apiClient from './api';
import {
  MAX_SOLVES_PAGE_SIZE,
  clampSolvesPageSize,
  collectAllSolvedProblemSlugs,
} from '../utils/profileUtils';

export { MAX_SOLVES_PAGE_SIZE };

let inFlightSolvedSlugsPromise = null;
let solvedSlugsRequestVersion = 0;

export function invalidateSolvedSlugsCache() {
  solvedSlugsRequestVersion += 1;
  inFlightSolvedSlugsPromise = null;
}

export async function fetchMyStats() {
  const response = await apiClient.get('/api/users/me/stats');
  return response.data;
}

export async function fetchMySubmissions({ page = 0, size = 10, verdict = 'ALL' } = {}) {
  const params = { page, size };
  if (verdict && verdict !== 'ALL') {
    params.verdict = verdict;
  }
  const response = await apiClient.get('/api/users/me/submissions', { params });
  return response.data;
}

export async function fetchMySolvedProblems({ page = 0, size = 10 } = {}) {
  const safeSize = clampSolvesPageSize(size);
  const safePage = Math.max(0, Number.isFinite(page) ? Math.trunc(page) : 0);
  const response = await apiClient.get('/api/users/me/solves', {
    params: { page: safePage, size: safeSize },
  });
  return response.data;
}

/**
 * Fetches all solved problem slugs using backend-valid page sizes (<= 50),
 * deduplicating concurrent in-flight requests so fast tab/subject switches do not spam the API.
 */
export function fetchAllMySolvedProblemSlugs({ maxPages = 50 } = {}) {
  if (inFlightSolvedSlugsPromise) {
    return inFlightSolvedSlugsPromise;
  }

  const requestVersion = solvedSlugsRequestVersion;
  const promise = collectAllSolvedProblemSlugs({
    fetchPage: ({ page, size }) => fetchMySolvedProblems({ page, size }),
    pageSize: MAX_SOLVES_PAGE_SIZE,
    maxPages,
  }).finally(() => {
    if (requestVersion === solvedSlugsRequestVersion) {
      inFlightSolvedSlugsPromise = null;
    }
  });

  inFlightSolvedSlugsPromise = promise;
  return promise;
}
