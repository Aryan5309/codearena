import apiClient from './api';

function extractHintError(error, fallback) {
  const status = error?.response?.status ?? null;
  const serverMessage = error?.response?.data?.message;
  const err = new Error(serverMessage || fallback);
  err.status = status;
  return err;
}

/**
 * Fetches authenticated student's progressive hint status for a problem:
 * GET /api/problems/{slug}/hints
 */
export async function fetchProblemHints(slug, { signal } = {}) {
  try {
    const response = await apiClient.get(
      `/api/problems/${encodeURIComponent(slug)}/hints`,
      { signal },
    );
    return response.data;
  } catch (error) {
    if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
      throw error;
    }
    throw extractHintError(error, 'Could not load hints right now.');
  }
}

/**
 * Sequentially reveals the next progressive hint (1 -> 2 -> 3):
 * POST /api/problems/{slug}/hints/{hintOrder}/reveal
 */
export async function revealProblemHint(slug, hintOrder) {
  try {
    const response = await apiClient.post(
      `/api/problems/${encodeURIComponent(slug)}/hints/${encodeURIComponent(hintOrder)}/reveal`,
    );
    return response.data;
  } catch (error) {
    throw extractHintError(error, `Could not reveal Hint ${hintOrder}.`);
  }
}
