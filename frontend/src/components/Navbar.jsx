import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import NotificationBell from './NotificationBell';

const NAV_LINKS = [
  { to: '/home', label: 'Problems' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/profile', label: 'Profile' },
];

const AUTH_ROUTES = new Set(['/auth', '/signin', '/signup']);

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isAdmin = Boolean(isAuthenticated && user?.role === 'ADMIN');
  const isAuthPage = AUTH_ROUTES.has(location.pathname);

  const closeMenu = () => setMobileMenuOpen(false);

  const handleSignOut = () => {
    logout();
    closeMenu();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E6E0D6] bg-[#FAF7F2]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        {/* Brand */}
        <Link
          to="/"
          onClick={closeMenu}
          className="group inline-flex min-h-[44px] items-center gap-2.5 text-[#18181B]"
        >
          <img
            src="/logo-icon.svg"
            alt=""
            aria-hidden="true"
            className="h-8 w-8 shrink-0"
          />
          <span className="font-display text-xl font-bold tracking-[-0.03em] text-[#18181B]">
            CodeArena
          </span>
        </Link>

        {/* Desktop Links (1024px+ / lg) */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              className={({ isActive }) =>
                [
                  'relative py-1 font-sans text-[14px] font-medium tracking-[-0.01em] transition-colors duration-200',
                  isActive
                    ? 'font-semibold text-[#D95D24]'
                    : 'text-[#57534E] hover:text-[#18181B]',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[15px] h-[2px] rounded-full bg-[#D95D24]"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Desktop Actions (1024px+ / lg) */}
        <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
          {isAuthenticated ? (
            <>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#18181B] bg-[#18181B] px-3 py-1.5 font-mono text-xs font-medium text-[#FAF7F2] transition-colors duration-200 hover:border-[#D95D24] hover:bg-[#D95D24]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Admin</span>
                </Link>
              )}
              {!isAuthPage && <NotificationBell isAuthenticated={isAuthenticated} />}
              <Link
                to="/profile"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
              >
                <User className="h-3.5 w-3.5 text-[#57534E]" aria-hidden="true" />
                <span>@{user.username}</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#18181B]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              {!isAuthPage && <NotificationBell isAuthenticated={isAuthenticated} />}
              <Link
                to="/auth"
                className="inline-flex min-h-[40px] items-center px-3 py-2 text-sm font-medium text-[#18181B] transition-colors duration-200 hover:text-[#D95D24]"
              >
                Sign In
              </Link>
              <Link
                to="/auth?mode=signup"
                className="inline-flex min-h-[40px] items-center rounded-lg bg-[#D95D24] px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-[#C2410C]"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile Actions (Bell + Profile + Hamburger) */}
        <div className="flex items-center gap-2 lg:hidden">
          {!isAuthPage && <NotificationBell isAuthenticated={isAuthenticated} />}
          {isAuthenticated && (
            <Link
              to="/profile"
              onClick={closeMenu}
              aria-label="Profile"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E0D6] bg-white text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
            >
              <User className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#E6E0D6] bg-white text-[#18181B]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="border-t border-[#E6E0D6] bg-[#FAF7F2] px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                onClick={closeMenu}
                className={({ isActive }) =>
                  [
                    'inline-flex min-h-[44px] items-center rounded-lg px-3 font-sans text-[15px] tracking-[-0.01em]',
                    isActive
                      ? 'bg-white font-semibold text-[#D95D24]'
                      : 'font-medium text-[#18181B] hover:bg-white',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}

            <div className="mt-2 flex flex-col gap-2 border-t border-[#E6E0D6] pt-3">
              {isAuthenticated ? (
                <>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={closeMenu}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 text-sm font-medium text-white"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
                      <span>Admin Dashboard</span>
                    </Link>
                  )}
                  <Link
                    to="/notifications"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-4 text-sm font-medium text-[#18181B]"
                  >
                    Notifications
                  </Link>
                  <Link
                    to="/updates"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-4 text-sm font-medium text-[#18181B]"
                  >
                    Platform Updates
                  </Link>
                  <Link
                    to="/profile"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-4 font-mono text-xs font-medium text-[#18181B]"
                  >
                    Signed in as @{user.username}
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 text-sm font-medium text-white"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/updates"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-4 text-sm font-medium text-[#18181B]"
                  >
                    Platform Updates
                  </Link>
                  <Link
                    to="/auth"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E6E0D6] bg-white px-4 text-sm font-medium text-[#18181B]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/auth?mode=signup"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#D95D24] px-4 text-sm font-medium text-white"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
