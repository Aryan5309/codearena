import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import Navbar from './components/Navbar';
import SiteFooter from './components/SiteFooter';
import RouteErrorBoundary from './components/RouteErrorBoundary';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const SubjectProblemsPage = lazy(() => import('./pages/SubjectProblemsPage'));
const TopicDetailPage = lazy(() => import('./pages/TopicDetailPage'));
const McqPracticePage = lazy(() => import('./pages/McqPracticePage'));
const SqlPracticeLibraryPage = lazy(() => import('./pages/SqlPracticeLibraryPage'));
const SqlWorkspacePage = lazy(() => import('./pages/SqlWorkspacePage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'));
const ProblemWorkspacePage = lazy(() => import('./pages/ProblemWorkspacePage'));
const RoadmapPage = lazy(() => import('./pages/RoadmapPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const FaqPage = lazy(() => import('./pages/FaqPage'));
const NotificationPage = lazy(() => import('./pages/NotificationPage'));
const UpdatesPage = lazy(() => import('./pages/UpdatesPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const AdminProtectedRoute = lazy(() => import('./components/admin/AdminProtectedRoute'));

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center font-mono text-xs tracking-wide text-[#57534E]">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
      <span>Loading view...</span>
    </div>
  );
}

function HashScrollManager() {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (pathname === '/' && hash === '#domains') {
      navigate('/home#domains', { replace: true });
      return undefined;
    }

    if (!hash) {
      window.scrollTo(0, 0);
      return undefined;
    }

    const id = hash.slice(1);
    const timer = window.setTimeout(() => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);

    return () => {
      window.clearTimeout(timer);
    };
  }, [pathname, hash, navigate]);

  return null;
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center font-mono text-xs tracking-wide text-[#57534E]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
        <span>Verifying session...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/auth" replace state={{ from }} />;
  }

  return children;
}

function AppLayout() {
  const location = useLocation();
  const isLanding = location.pathname === '/';
  const isWorkspace = location.pathname.startsWith('/workspace');
  const isAdminRoute = location.pathname.startsWith('/admin');

  if (isAdminRoute) {
    return (
      <RouteErrorBoundary>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route
              path="/admin/*"
              element={
                <AdminProtectedRoute>
                  <AdminDashboardPage />
                </AdminProtectedRoute>
              }
            />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    );
  }

  return (
    <div
      className={[
        'flex min-h-screen flex-col font-sans',
        isLanding ? 'bg-[#F8F6F1] text-[#121212]' : 'bg-[#FAF7F2] text-[#18181B]',
      ].join(' ')}
    >
      <HashScrollManager />
      {!isLanding && <Navbar />}

      <main
        className={
          isWorkspace || isLanding
            ? 'w-full flex-1'
            : 'mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10'
        }
      >
        <RouteErrorBoundary>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/subjects/:slug" element={<SubjectProblemsPage />} />
            <Route path="/subjects/:slug/topics/:topicSlug" element={<TopicDetailPage />} />
            <Route path="/subjects/:slug/mcq" element={<McqPracticePage />} />
            <Route
              path="/subjects/:slug/sql-practice"
              element={
                <ProtectedRoute>
                  <SqlPracticeLibraryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/subjects/:slug/sql-practice/:challengeId"
              element={
                <ProtectedRoute>
                  <SqlWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route path="/practice/mcq" element={<McqPracticePage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/signin" element={<AuthPage />} />
            <Route path="/signup" element={<AuthPage />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationPage />
                </ProtectedRoute>
              }
            />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/workspace" element={<Navigate to="/home" replace />} />
            <Route path="/workspace/:slug" element={<ProblemWorkspacePage />} />
            <Route path="/architecture" element={<RoadmapPage />} />
            <Route path="/about" element={<RoadmapPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/updates" element={<UpdatesPage />} />
            <Route path="/help" element={<Navigate to="/faq" replace />} />
            <Route path="/dashboard" element={<Navigate to="/home" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        </RouteErrorBoundary>
      </main>
      {!isWorkspace && <SiteFooter variant={isLanding ? 'landing' : 'default'} />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppLayout />
      </AuthProvider>
    </BrowserRouter>
  );
}
