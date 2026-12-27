import apiClient from './api';
import { createIdempotencyKey } from '../utils/submissionQueueUtils';
import { classifyWorkspaceApiError } from '../utils/workspaceUtils';

// Aligned above backend's 45s sequential execution wall budget for synchronous Run Code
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
 * Runs student source code against sample test cases only (non-persistent, requires JWT):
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
 * Enqueues a durable graded submission (HTTP 202 Accepted, or legacy 200 result in mocks):
 * POST /api/problems/{slug}/submit
 */
export async function submitProblemSolution(slug, { language, sourceCode, idempotencyKey }) {
  const key = idempotencyKey || createIdempotencyKey();
  try {
    const response = await apiClient.post(
      `/api/problems/${encodeURIComponent(slug)}/submit`,
      { language, sourceCode },
      {
        timeout: 20000,
        headers: { 'Idempotency-Key': key },
      },
    );
    return response.data;
  } catch (error) {
    throw toWorkspaceError(error, 'Submission failed.');
  }
}

/**
 * Polls an owned submission job's durable status:
 * GET /api/problems/{slug}/submissions/jobs/{jobId}
 */
export async function fetchSubmissionJob(slug, jobId, { signal } = {}) {
  try {
    const response = await apiClient.get(
      `/api/problems/${encodeURIComponent(slug)}/submissions/jobs/${encodeURIComponent(jobId)}`,
      { signal },
    );
    return response.data;
  } catch (error) {
    if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
      throw error;
    }
    throw toWorkspaceError(error, 'Could not fetch submission status.');
  }
}

/**
 * Recovers active QUEUED/RUNNING jobs for this student & problem after page reload:
 * GET /api/problems/{slug}/submissions/active
 */
export async function fetchActiveSubmissionJobs(slug, { signal } = {}) {
  try {
    const response = await apiClient.get(
      `/api/problems/${encodeURIComponent(slug)}/submissions/active`,
      { signal },
    );
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
      throw error;
    }
    // Gracefully treat absent/404 active-job endpoints as empty list
    if (error?.response?.status === 404 || error?.response?.status === 401) {
      return [];
    }
    throw toWorkspaceError(error, 'Could not check active submissions.');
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
