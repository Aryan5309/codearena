import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from '../components/admin/AdminLayout';
import AdminNotificationsPanel from '../components/admin/AdminNotificationsPanel';
import AdminOverview from '../components/admin/AdminOverview';
import AdminSettings from '../components/admin/AdminSettings';
import AnnouncementManagement from '../components/admin/AnnouncementManagement';
import McqManagement from '../components/admin/McqManagement';
import ProblemManagement from '../components/admin/ProblemManagement';
import SqlChallengeManagement from '../components/admin/SqlChallengeManagement';
import SubjectManagement from '../components/admin/SubjectManagement';
import SubmissionManagement from '../components/admin/SubmissionManagement';
import TopicManagement from '../components/admin/TopicManagement';
import AdminStudentProfilePage from '../components/admin/AdminStudentProfilePage';
import UserManagement from '../components/admin/UserManagement';

export default function AdminDashboardPage() {
  return (
    <AdminLayout>
      <Routes>
        <Route index element={<AdminOverview />} />
        <Route path="problems" element={<ProblemManagement />} />
        <Route path="subjects" element={<SubjectManagement />} />
        <Route path="topics" element={<TopicManagement />} />
        <Route path="mcqs" element={<McqManagement />} />
        <Route path="sql-challenges" element={<SqlChallengeManagement />} />
        <Route path="users" element={<UserManagement />} />
        <Route path="users/:userId" element={<AdminStudentProfilePage />} />
        <Route path="submissions" element={<SubmissionManagement />} />
        <Route path="notifications" element={<AdminNotificationsPanel />} />
        <Route path="announcements" element={<AnnouncementManagement />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AdminLayout>
  );
}
