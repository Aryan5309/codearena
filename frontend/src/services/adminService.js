import apiClient from './api';

export function extractAdminErrorMessage(error, fallback = 'Action could not be completed.') {
  const status = error?.response?.status;
  const serverMessage = error?.response?.data?.message;
  if (status === 403) {
    return 'Administrator privileges are required for this action.';
  }
  if (status === 401) {
    return 'Your session has expired. Please sign in again.';
  }
  if (serverMessage && typeof serverMessage === 'string') {
    return serverMessage;
  }
  return fallback;
}

export async function fetchAdminDashboard() {
  const response = await apiClient.get('/api/admin/dashboard');
  return response.data;
}

export async function fetchAdminSubjects() {
  const response = await apiClient.get('/api/admin/subjects');
  return Array.isArray(response.data) ? response.data : [];
}

export async function createAdminSubject(payload) {
  const response = await apiClient.post('/api/admin/subjects', payload);
  return response.data;
}

export async function updateAdminSubject(id, payload) {
  const response = await apiClient.put(`/api/admin/subjects/${encodeURIComponent(id)}`, payload);
  return response.data;
}

export async function updateAdminSubjectStatus(id, payload) {
  const response = await apiClient.patch(
    `/api/admin/subjects/${encodeURIComponent(id)}/status`,
    payload,
  );
  return response.data;
}

export async function fetchAdminProblems(params = {}) {
  const response = await apiClient.get('/api/admin/problems', { params });
  return response.data;
}

export async function fetchAdminProblemDetail(id) {
  const response = await apiClient.get(`/api/admin/problems/${encodeURIComponent(id)}`);
  return response.data;
}

export async function createAdminProblem(payload) {
  const response = await apiClient.post('/api/admin/problems', payload);
  return response.data;
}

export async function updateAdminProblem(id, payload) {
  const response = await apiClient.put(`/api/admin/problems/${encodeURIComponent(id)}`, payload);
  return response.data;
}

export async function publishAdminProblem(id, published) {
  const response = await apiClient.patch(
    `/api/admin/problems/${encodeURIComponent(id)}/publish`,
    { published },
  );
  return response.data;
}

export async function addAdminTestCase(problemId, payload) {
  const response = await apiClient.post(
    `/api/admin/problems/${encodeURIComponent(problemId)}/test-cases`,
    payload,
  );
  return response.data;
}

export async function updateAdminTestCase(problemId, testCaseId, payload) {
  const response = await apiClient.put(
    `/api/admin/problems/${encodeURIComponent(problemId)}/test-cases/${encodeURIComponent(testCaseId)}`,
    payload,
  );
  return response.data;
}

export async function deleteAdminTestCase(problemId, testCaseId) {
  await apiClient.delete(
    `/api/admin/problems/${encodeURIComponent(problemId)}/test-cases/${encodeURIComponent(testCaseId)}`,
  );
}

export async function fetchAdminUsers(params = {}) {
  const response = await apiClient.get('/api/admin/users', { params });
  return response.data;
}

export async function fetchAdminUserDetail(id) {
  const response = await apiClient.get(`/api/admin/users/${encodeURIComponent(id)}`);
  return response.data;
}

export async function updateAdminUserStatus(id, active) {
  const response = await apiClient.patch(
    `/api/admin/users/${encodeURIComponent(id)}/status`,
    { active },
  );
  return response.data;
}

export async function updateAdminUserRole(id, role) {
  const response = await apiClient.patch(
    `/api/admin/users/${encodeURIComponent(id)}/role`,
    { role },
  );
  return response.data;
}

export async function fetchAdminSubmissions(params = {}) {
  const response = await apiClient.get('/api/admin/submissions', { params });
  return response.data;
}

export async function fetchAdminSubmissionDetail(id) {
  const response = await apiClient.get(`/api/admin/submissions/${encodeURIComponent(id)}`);
  return response.data;
}

export async function fetchAdminAnnouncements(params = {}) {
  const response = await apiClient.get('/api/admin/announcements', { params });
  return response.data;
}

export async function createAdminAnnouncement(payload) {
  const response = await apiClient.post('/api/admin/announcements', payload);
  return response.data;
}

export async function updateAdminAnnouncement(id, payload) {
  const response = await apiClient.put(
    `/api/admin/announcements/${encodeURIComponent(id)}`,
    payload,
  );
  return response.data;
}

export async function publishAdminAnnouncement(id) {
  const response = await apiClient.patch(
    `/api/admin/announcements/${encodeURIComponent(id)}/publish`,
  );
  return response.data;
}

export async function unpublishAdminAnnouncement(id) {
  const response = await apiClient.patch(
    `/api/admin/announcements/${encodeURIComponent(id)}/unpublish`,
  );
  return response.data;
}

export async function archiveAdminAnnouncement(id) {
  const response = await apiClient.patch(
    `/api/admin/announcements/${encodeURIComponent(id)}/archive`,
  );
  return response.data;
}

export async function fetchAdminNotificationStats() {
  const response = await apiClient.get('/api/admin/notifications');
  return response.data;
}

export async function sendAdminNotification(payload) {
  const response = await apiClient.post('/api/admin/notifications', payload);
  return response.data;
}

export async function fetchAdminAuditLogs(params = {}) {
  const response = await apiClient.get('/api/admin/audit-logs', { params });
  return response.data;
}

export async function fetchAdminTopics(subjectId) {
  const response = await apiClient.get(
    `/api/admin/subjects/${encodeURIComponent(subjectId)}/topics`,
  );
  return Array.isArray(response.data) ? response.data : [];
}

export async function createAdminTopic(subjectId, payload) {
  const response = await apiClient.post(
    `/api/admin/subjects/${encodeURIComponent(subjectId)}/topics`,
    payload,
  );
  return response.data;
}

export async function updateAdminTopic(topicId, payload) {
  const response = await apiClient.put(
    `/api/admin/topics/${encodeURIComponent(topicId)}`,
    payload,
  );
  return response.data;
}

export async function publishAdminTopic(topicId) {
  const response = await apiClient.patch(
    `/api/admin/topics/${encodeURIComponent(topicId)}/publish`,
  );
  return response.data;
}

export async function unpublishAdminTopic(topicId) {
  const response = await apiClient.patch(
    `/api/admin/topics/${encodeURIComponent(topicId)}/unpublish`,
  );
  return response.data;
}

export async function fetchAdminMcqs(params = {}) {
  const response = await apiClient.get('/api/admin/mcq/questions', { params });
  return response.data;
}

export async function fetchAdminMcqDetail(questionId) {
  const response = await apiClient.get(
    `/api/admin/mcq/questions/${encodeURIComponent(questionId)}`,
  );
  return response.data;
}

export async function createAdminMcq(payload) {
  const response = await apiClient.post('/api/admin/mcq/questions', payload);
  return response.data;
}

export async function updateAdminMcq(questionId, payload) {
  const response = await apiClient.put(
    `/api/admin/mcq/questions/${encodeURIComponent(questionId)}`,
    payload,
  );
  return response.data;
}

export async function publishAdminMcq(questionId) {
  const response = await apiClient.patch(
    `/api/admin/mcq/questions/${encodeURIComponent(questionId)}/publish`,
  );
  return response.data;
}

export async function unpublishAdminMcq(questionId) {
  const response = await apiClient.patch(
    `/api/admin/mcq/questions/${encodeURIComponent(questionId)}/unpublish`,
  );
  return response.data;
}

// ==========================================
// Admin SQL Challenge Management (Stage 19.3B)
// ==========================================

export async function fetchAdminSqlChallenges(params = {}) {
  const response = await apiClient.get('/api/admin/sql/challenges', { params });
  return response.data;
}

export async function fetchAdminSqlChallengeDetail(id) {
  const response = await apiClient.get(`/api/admin/sql/challenges/${encodeURIComponent(id)}`);
  return response.data;
}

export async function createAdminSqlChallenge(payload) {
  const response = await apiClient.post('/api/admin/sql/challenges', payload);
  return response.data;
}

export async function updateAdminSqlChallenge(id, payload) {
  const response = await apiClient.put(`/api/admin/sql/challenges/${encodeURIComponent(id)}`, payload);
  return response.data;
}

export async function publishAdminSqlChallenge(id, published) {
  const response = await apiClient.patch(
    `/api/admin/sql/challenges/${encodeURIComponent(id)}/publish`,
    { published: Boolean(published) },
  );
  return response.data;
}

export async function addAdminSqlTestCase(challengeId, payload) {
  const response = await apiClient.post(
    `/api/admin/sql/challenges/${encodeURIComponent(challengeId)}/test-cases`,
    payload,
  );
  return response.data;
}

export async function updateAdminSqlTestCase(challengeId, testCaseId, payload) {
  const response = await apiClient.put(
    `/api/admin/sql/challenges/${encodeURIComponent(challengeId)}/test-cases/${encodeURIComponent(testCaseId)}`,
    payload,
  );
  return response.data;
}

export async function deleteAdminSqlTestCase(challengeId, testCaseId) {
  await apiClient.delete(
    `/api/admin/sql/challenges/${encodeURIComponent(challengeId)}/test-cases/${encodeURIComponent(testCaseId)}`,
  );
}

export async function validateAdminSqlChallenge(challengeId, referenceQuery) {
  const response = await apiClient.post(
    `/api/admin/sql/challenges/${encodeURIComponent(challengeId)}/validate`,
    { referenceQuery },
  );
  return response.data;
}

// ==========================================
// Admin Complete Student Profile & Analytics (Read-Only)
// ==========================================

export async function fetchAdminStudentProfile(userId) {
  const response = await apiClient.get(`/api/admin/users/${encodeURIComponent(userId)}/profile`);
  return response.data;
}

export async function fetchAdminStudentXpHistory(userId, params = {}) {
  const response = await apiClient.get(
    `/api/admin/users/${encodeURIComponent(userId)}/xp-history`,
    { params },
  );
  return response.data;
}

export async function fetchAdminStudentCodingActivity(userId, params = {}) {
  const response = await apiClient.get(
    `/api/admin/users/${encodeURIComponent(userId)}/coding-activity`,
    { params },
  );
  return response.data;
}

export async function fetchAdminStudentMcqHistory(userId, params = {}) {
  const response = await apiClient.get(
    `/api/admin/users/${encodeURIComponent(userId)}/mcq-history`,
    { params },
  );
  return response.data;
}

export async function fetchAdminStudentMcqAttemptDetail(userId, attemptId) {
  const response = await apiClient.get(
    `/api/admin/users/${encodeURIComponent(userId)}/mcq-attempts/${encodeURIComponent(attemptId)}`,
  );
  return response.data;
}

export async function fetchAdminStudentMockTests(userId, params = {}) {
  const response = await apiClient.get(
    `/api/admin/users/${encodeURIComponent(userId)}/mock-tests`,
    { params },
  );
  return response.data;
}

export async function fetchAdminStudentSubjectProgress(userId) {
  const response = await apiClient.get(
    `/api/admin/users/${encodeURIComponent(userId)}/subject-progress`,
  );
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchAdminStudentActivity(userId, params = {}) {
  const response = await apiClient.get(
    `/api/admin/users/${encodeURIComponent(userId)}/activity`,
    { params },
  );
  return response.data;
}
