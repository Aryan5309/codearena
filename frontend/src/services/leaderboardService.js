import apiClient from './api';

export async function fetchLeaderboard({ page = 0, size = 10 } = {}) {
  const response = await apiClient.get('/api/leaderboard', {
    params: { page, size },
  });
  return response.data;
}
