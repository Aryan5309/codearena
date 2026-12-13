import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { BACKEND_WAKING_EVENT } from './services/api';
import { formatColdStartNotice } from './utils/coldStartUtils';
import Navbar from './components/Navbar';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const SubjectProblemsPage = lazy(() => import('./pages/SubjectProblemsPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ProblemWorkspacePage = lazy(() => import('./pages/ProblemWorkspacePage'));
const RoadmapPage = lazy(() => import('./pages/RoadmapPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const FaqPage = lazy(() => import('./pages/FaqPage'));

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center font-mono text-xs text-[#20283D]/70">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#4059C7]" aria-hidden="true" />
      <span>Loading view...</span>
    </div>
  );
}

function HashScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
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
  }, [pathname, hash]);

  return null;
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center font-mono text-xs text-[#20283D]/70">
        Verifying session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  return children;
}

function BackendWakeBanner() {
  const [wakeState, setWakeState] = useState({ waking: false, attempt: 0, maxAttempts: 3 });

  useEffect(() => {
    const handleWakeEvent = (event) => {
      const detail = event?.detail;
      if (!detail) return;
      setWakeState({
        waking: Boolean(detail.waking),
        attempt: detail.attempt || 0,
        maxAttempts: detail.maxAttempts || 3,
      });
    };

    window.addEventListener(BACKEND_WAKING_EVENT, handleWakeEvent);
    return () => {
      window.removeEventListener(BACKEND_WAKING_EVENT, handleWakeEvent);
    };
  }, []);

  if (!wakeState.waking) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-xs text-[#92400E]"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-2">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
        <span>{formatColdStartNotice(wakeState.attempt, wakeState.maxAttempts)}</span>
      </div>
    </div>
  );
}

function AppLayout() {
  const location = useLocation();
  const isWorkspace = location.pathname.startsWith('/workspace');

  return (
    <div className="flex min-h-screen flex-col bg-[#F2EFE7] text-[#20283D]">
      <HashScrollManager />
      <Navbar />
      <BackendWakeBanner />

      <main
        className={
          isWorkspace
            ? 'w-full flex-1'
            : 'mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10'
        }
      >
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/subjects/:slug" element={<SubjectProblemsPage />} />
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
            <Route path="/workspace" element={<Navigate to="/home" replace />} />
            <Route path="/workspace/:slug" element={<ProblemWorkspacePage />} />
            <Route path="/architecture" element={<RoadmapPage />} />
            <Route path="/about" element={<RoadmapPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/help" element={<Navigate to="/faq" replace />} />
          </Routes>
        </Suspense>
      </main>

      {!isWorkspace && (
        <footer className="border-t border-[#D9D5CB] bg-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-xs text-[#20283D]/70 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-serif text-base font-semibold text-[#20283D]">
                CodeArena
              </span>
              <span>· Multi-Subject Coding Practice Platform</span>
            </div>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-4 gap-y-2"
            >
              <Link to="/" className="hover:text-[#4059C7]">
                Overview
              </Link>
              <Link to="/home" className="hover:text-[#4059C7]">
                Subjects
              </Link>
              <Link to="/architecture" className="hover:text-[#4059C7]">
                About &amp; Roadmap
              </Link>
              <Link to="/faq" className="hover:text-[#4059C7]">
                FAQ
              </Link>
              <Link to="/privacy" className="hover:text-[#4059C7]">
                Privacy
              </Link>
              <Link to="/terms" className="hover:text-[#4059C7]">
                Terms
              </Link>
              <Link to="/contact" className="hover:text-[#4059C7]">
                Contact
              </Link>
            </nav>
          </div>
        </footer>
      )}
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
