import { Link, Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { isAdminUser } from '../../utils/adminUtils';

export default function AdminProtectedRoute({ children }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F0F12] font-mono text-xs text-[#A1A1AA]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
        <span>Verifying administrator session...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/auth" replace state={{ from }} />;
  }

  if (!isAdminUser(user)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F0F12] px-4 py-12 text-[#FAF7F2]">
        <div className="w-full max-w-md rounded-xl border border-[#27272E] bg-[#16161B] p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-rose-400">
            Access Denied
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-[#FAF7F2]">
            Administrator Access Required
          </h1>
          <p className="mt-2 font-sans text-sm leading-relaxed text-[#A1A1AA]">
            This private console is restricted to authorized CodeArena administrators. Your current account does not have admin privileges.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/home"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[#D95D24] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C]"
            >
              Return to Problems
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[#27272E] bg-[#0F0F12] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-colors hover:border-[#D95D24]"
            >
              Go Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
