import apiClient from './api';
import { classifyWorkspaceApiError } from '../utils/workspaceUtils';

// Aligned above backend's 45s sequential execution wall budget so server budget/503 returns cleanly first
const EXECUTION_TIMEOUT_MS = 55000;

function toWorkspaceError(error, fallbackMessage) {
  const details = classifyWorkspaceApiError(error, fallbackMessage);
  const err = new Error(details.message);
  err.details = details;
  err.status = details.status;
  return err;
}

/**
 * Fetches complete problem statement and visible sample test cases:
 * GET /api/problems/{slug}
 */
export async function fetchProblemDetail(slug) {
  try {
    const response = await apiClient.get(`/api/problems/${encodeURIComponent(slug)}`);
    return response.data;
  } catch (error) {
    throw toWorkspaceError(error, 'Failed to load problem details.');
  }
}

/**
 * Runs student source code against sample test cases only (requires JWT):
 * POST /api/problems/{slug}/run
 */
export async function runProblemCode(slug, { language, sourceCode }) {
  try {
    const response = await apiClient.post(
      `/api/problems/${encodeURIComponent(slug)}/run`,
      { language, sourceCode },
      { timeout: EXECUTION_TIMEOUT_MS },
    );
    return response.data;
  } catch (error) {
    throw toWorkspaceError(error, 'Code execution failed.');
  }
}

/**
 * Submits student source code for evaluation against all test cases (requires JWT):
 * POST /api/problems/{slug}/submit
 */
export async function submitProblemSolution(slug, { language, sourceCode }) {
  try {
    const response = await apiClient.post(
      `/api/problems/${encodeURIComponent(slug)}/submit`,
      { language, sourceCode },
      { timeout: EXECUTION_TIMEOUT_MS },
    );
    return response.data;
  } catch (error) {
    throw toWorkspaceError(error, 'Submission failed.');
  }
}

/**
 * Fetches the authenticated student's submission history for this problem:
 * GET /api/problems/{slug}/submissions
 */
export async function fetchProblemSubmissions(slug) {
  try {
    const response = await apiClient.get(
      `/api/problems/${encodeURIComponent(slug)}/submissions`,
    );
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    throw toWorkspaceError(error, 'Failed to load submission history.');
  }
}
