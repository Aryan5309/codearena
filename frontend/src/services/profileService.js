import apiClient from './api';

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
  const response = await apiClient.get('/api/users/me/solves', {
    params: { page, size },
  });
  return response.data;
}
