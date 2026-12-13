import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';

const NAV_LINKS = [
  { to: '/#domains', label: 'Subjects' },
  { to: '/home', label: 'Problems' },
  { to: '/#leaderboard', label: 'Leaderboard' },
  { to: '/profile', label: 'Profile' },
  { to: '/architecture', label: 'About' },
  { to: '/faq', label: 'FAQ' },
];

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const closeMenu = () => setMobileMenuOpen(false);

  const handleSignOut = () => {
    logout();
    closeMenu();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#D9D5CB] bg-[#F2EFE7]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        {/* Brand */}
        <Link
          to="/"
          onClick={closeMenu}
          className="group inline-flex min-h-[44px] items-center gap-2.5 text-[#20283D]"
        >
          <img
            src="/logo-icon.svg"
            alt=""
            aria-hidden="true"
            className="h-8 w-8 shrink-0"
          />
          <span className="font-serif text-xl font-semibold tracking-tight text-[#20283D]">
            CodeArena
          </span>
        </Link>

        {/* Desktop Links (1024px+ / lg) */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((item) =>
            item.to.startsWith('/#') ? (
              <Link
                key={item.label}
                to={item.to}
                className="text-sm font-medium text-[#20283D]/75 transition-colors hover:text-[#20283D]"
              >
                {item.label}
              </Link>
            ) : (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) =>
                  [
                    'text-sm font-medium transition-colors',
                    isActive
                      ? 'text-[#4059C7]'
                      : 'text-[#20283D]/75 hover:text-[#20283D]',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ),
          )}
        </nav>

        {/* Desktop Actions (1024px+ / lg) */}
        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          {isAuthenticated ? (
            <>
              <Link
                to="/profile"
                className="inline-flex min-h-[40px] items-center border border-[#D9D5CB] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#20283D] transition-colors hover:border-[#4059C7] hover:text-[#4059C7]"
              >
                @{user.username}
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#D9D5CB] bg-[#F2EFE7] px-3 py-1.5 text-xs font-semibold text-[#20283D] transition-colors hover:border-[#20283D]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/auth"
                className="inline-flex min-h-[40px] items-center px-3 py-2 text-sm font-medium text-[#20283D] transition-colors hover:text-[#4059C7]"
              >
                Sign In
              </Link>
              <Link
                to="/auth?mode=signup"
                className="inline-flex min-h-[40px] items-center bg-[#4059C7] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#20283D]"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-11 w-11 items-center justify-center border border-[#D9D5CB] bg-white text-[#20283D] lg:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="border-t border-[#D9D5CB] bg-[#F2EFE7] px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) =>
              item.to.startsWith('/#') ? (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={closeMenu}
                  className="inline-flex min-h-[44px] items-center px-3 text-sm font-medium text-[#20283D] hover:bg-white"
                >
                  {item.label}
                </Link>
              ) : (
                <NavLink
                  key={item.label}
                  to={item.to}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    [
                      'inline-flex min-h-[44px] items-center px-3 text-sm font-medium',
                      isActive ? 'bg-white text-[#4059C7]' : 'text-[#20283D] hover:bg-white',
                    ].join(' ')
                  }
                >
                  {item.label}
                </NavLink>
              ),
            )}

            <div className="mt-2 flex flex-col gap-2 border-t border-[#D9D5CB] pt-3">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/profile"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center border border-[#D9D5CB] bg-white px-4 font-mono text-xs font-medium text-[#20283D]"
                  >
                    Signed in as @{user.username}
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-[#D9D5CB] bg-[#20283D] px-4 text-sm font-semibold text-white"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/auth"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center border border-[#D9D5CB] bg-white px-4 text-sm font-medium text-[#20283D]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/auth?mode=signup"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center bg-[#4059C7] px-4 text-sm font-semibold text-white"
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
