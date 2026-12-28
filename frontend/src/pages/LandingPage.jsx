import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import CodeArenaHeroArtwork from '../components/CodeArenaHeroArtwork';

const HERO_HEADLINE_LINES = ['PRACTICE EVERY', 'CODING SUBJECT'];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Choose Your Subject',
    description:
      'Pick an active curriculum track such as DSA or Java, filtered cleanly by domain and difficulty.',
  },
  {
    step: '02',
    title: 'Code & Run Test Cases',
    description:
      'Write your solution in the built-in code editor on desktop or mobile and test it against sample cases right away.',
  },
  {
    step: '03',
    title: 'Earn XP & Rank Up',
    description:
      'Unlock first-solve XP rewards on accepted submissions and track your accuracy on the leaderboard.',
  },
];

function CodeArenaBrandMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="h-6 w-6 shrink-0"
    >
      <path
        d="M9 5H6.5C5.67 5 5 5.67 5 6.5V9.2C5 9.9 4.5 10.6 3.8 10.9L3 11.2V12.8L3.8 13.1C4.5 13.4 5 14.1 5 14.8V17.5C5 18.33 5.67 19 6.5 19H9"
        stroke="#121212"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15 5H17.5C18.33 5 19 5.67 19 6.5V9.2C19 9.9 19.5 10.6 20.2 10.9L21 11.2V12.8L20.2 13.1C19.5 13.4 19 14.1 19 14.8V17.5C19 18.33 18.33 19 17.5 19H15"
        stroke="#121212"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="9.5" y="9.5" width="5" height="5" rx="1.2" fill="#D24B3E" />
    </svg>
  );
}

export default function LandingPage() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const headerRef = useRef(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin = Boolean(isAuthenticated && user?.role === 'ADMIN');

  const closeMenu = () => setMobileMenuOpen(false);

  const handleSignOut = () => {
    logout();
    closeMenu();
    navigate('/');
  };

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    const handlePointerDown = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [mobileMenuOpen]);

  return (
    <div className="overflow-x-hidden bg-[#F8F6F1] font-['Figtree'] text-[#121212]">
      {/* 1. Full-Viewport Editorial Illustrated Studio Hero */}
      <section
        aria-labelledby="hero-heading"
        className="relative flex flex-col justify-between overflow-hidden bg-[#F8F6F1] md:min-h-[100svh]"
      >
        {/* Subtle SVG Fractal-Noise Paper Grain Overlay */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full opacity-[0.2] mix-blend-multiply"
        >
          <filter id="codearena-paper-grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="3"
              stitchTiles="stitch"
            />
          </filter>
          <rect width="100%" height="100%" filter="url(#codearena-paper-grain)" />
        </svg>

        {/* Top Editorial Navbar Inside Hero */}
        <header ref={headerRef} className="relative z-30 border-b border-[#121212]/10">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
            <Link
              to="/"
              onClick={closeMenu}
              className="group inline-flex min-h-[44px] items-center gap-2.5 text-[#121212]"
            >
              <CodeArenaBrandMark />
              <span className="hero-condensed-display font-['Archivo'] text-xl font-extrabold uppercase tracking-[-0.02em] text-[#121212]">
                CODEARENA
              </span>
            </Link>

            <div className="flex items-center gap-2.5">
              {isAuthenticated ? (
                <>
                  {/* Desktop Authenticated Actions */}
                  <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
                    {isAdmin && (
                      <Link
                        to="/admin"
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#121212] bg-[#121212] px-3.5 py-1.5 font-mono text-xs font-medium text-[#F8F6F1] transition-colors duration-200 hover:border-[#D24B3E] hover:bg-[#D24B3E]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Admin</span>
                      </Link>
                    )}
                    <Link
                      to="/profile"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#121212]/15 bg-white px-3.5 py-1.5 font-mono text-xs font-medium text-[#121212] transition-colors duration-200 hover:border-[#D24B3E] hover:text-[#D24B3E]"
                    >
                      <User className="h-3.5 w-3.5 text-[#4A4A48]" aria-hidden="true" />
                      <span>@{user.username}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#121212]/15 bg-[#F8F6F1] px-3.5 py-1.5 text-xs font-medium text-[#121212] transition-colors duration-200 hover:border-[#121212]"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  {/* Mobile / Tablet Authenticated Actions */}
                  <div className="flex items-center gap-2 lg:hidden">
                    <Link
                      to="/profile"
                      onClick={closeMenu}
                      aria-label="Profile"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#121212]/15 bg-white text-[#121212] transition-colors duration-200 hover:border-[#D24B3E] hover:text-[#D24B3E]"
                    >
                      <User className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen((prev) => !prev)}
                      aria-expanded={mobileMenuOpen}
                      aria-controls="mobile-nav-drawer"
                      aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#121212]/15 bg-white text-[#121212]"
                    >
                      {mobileMenuOpen ? (
                        <X className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Menu className="h-5 w-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <Link
                  to="/auth?mode=signup"
                  className="group inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#D24B3E] px-5 py-2 font-['Figtree'] text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#BC3F33]"
                >
                  <span>Get Started</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-rotate-45"
                    aria-hidden="true"
                  />
                </Link>
              )}
            </div>
          </div>

          {/* Mobile Authenticated Drawer */}
          {isAuthenticated && mobileMenuOpen && (
            <nav
              id="mobile-nav-drawer"
              aria-label="Mobile navigation"
              className="border-t border-[#121212]/10 bg-[#F8F6F1] px-4 py-3 lg:hidden"
            >
              <div className="flex flex-col gap-2">
                <Link
                  to="/home"
                  onClick={closeMenu}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#121212]/15 bg-white px-4 text-sm font-medium text-[#121212]"
                >
                  Subjects
                </Link>
                <Link
                  to="/leaderboard"
                  onClick={closeMenu}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#121212]/15 bg-white px-4 text-sm font-medium text-[#121212]"
                >
                  Leaderboard
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={closeMenu}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#121212] px-4 text-sm font-medium text-white"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#D24B3E]" aria-hidden="true" />
                    <span>Admin Dashboard</span>
                  </Link>
                )}
                <Link
                  to="/profile"
                  onClick={closeMenu}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#121212]/15 bg-white px-4 font-mono text-xs font-medium text-[#121212]"
                >
                  Signed in as @{user.username}
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#121212] px-4 text-sm font-medium text-white"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </nav>
          )}
        </header>

        {/* Centered Editorial Headline, Subheadline & CTAs */}
        <div className="relative z-20 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 pt-9 pb-4 text-center sm:px-6 sm:pt-12 sm:pb-6 lg:pb-2">
          <h1
            id="hero-heading"
            className="hero-condensed-display font-['Archivo'] text-[clamp(2.5rem,8.5vw,6.5rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.03em] text-[#121212]"
          >
            <span className="sr-only">One Arena. </span>
            {HERO_HEADLINE_LINES.map((line, index) => (
              <span key={line} className="block overflow-hidden pb-1">
                <motion.span
                  className="block"
                  initial={shouldReduceMotion ? false : { y: '108%' }}
                  animate={{ y: '0%' }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.65,
                    delay: shouldReduceMotion ? 0 : index * 0.09,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.5,
              delay: shouldReduceMotion ? 0 : 0.2,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mt-5 max-w-2xl font-['Figtree'] text-[16px] font-normal leading-[1.45] text-[#4A4A48] sm:text-[18px] md:text-[20px]"
          >
            <span className="block font-medium text-[#121212]">
              Practice every coding subject.
            </span>
            <span className="mt-1.5 block text-[15px] font-normal text-[#57534E] sm:text-[16px]">
              CodeArena built by a student, for students.
            </span>
          </motion.p>

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.45,
              delay: shouldReduceMotion ? 0 : 0.28,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mt-7 flex flex-wrap items-center justify-center gap-5"
          >
            <Link
              to={isAuthenticated ? '/home' : '/auth?mode=signup'}
              className="group inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#D24B3E] px-6 py-3 font-['Figtree'] text-[15px] font-semibold text-white transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#BC3F33]"
            >
              <span>{isAuthenticated ? 'Go to Subjects' : 'Start Practicing'}</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:-rotate-45"
                aria-hidden="true"
              />
            </Link>

            <Link
              to="/home"
              className="inline-flex min-h-[44px] items-center font-['Figtree'] text-[15px] font-semibold text-[#121212] underline decoration-[1.5px] underline-offset-[7px] transition-colors duration-200 hover:text-[#D24B3E]"
            >
              Explore Subjects
            </Link>
          </motion.div>
        </div>

        {/* Full-Bleed Editorial Studio Bottom Illustration */}
        <div className="relative z-10 mt-auto w-full lg:-mt-14 xl:-mt-20">
          <CodeArenaHeroArtwork />
        </div>
      </section>

      {/* 2. How CodeArena Works — 3-Step Editorial Strip */}
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <section aria-labelledby="workflow-heading" className="space-y-6 py-16 sm:py-24">
          <div>
            <p className="eyebrow-label text-[#D24B3E]">Structured Workflow</p>
            <h2
              id="workflow-heading"
              className="mt-2 font-['Figtree'] text-2xl font-bold leading-[1.12] tracking-[-0.03em] text-[#121212] sm:text-[34px]"
            >
              Focused From First Line to Accepted
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={shouldReduceMotion ? false : { opacity: 1, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.3, delay: shouldReduceMotion ? 0 : idx * 0.05, ease: 'easeOut' }}
                className="rounded-lg border border-[#E6E0D6] bg-white p-5 transition-colors duration-200 hover:border-[#D24B3E]/60"
              >
                <span className="font-mono text-xs font-semibold tracking-wider tabular-nums text-[#D24B3E]">
                  {item.step}
                </span>
                <h3 className="mt-2 font-['Figtree'] text-[18px] font-semibold leading-snug tracking-[-0.02em] text-[#121212] sm:text-[20px]">
                  {item.title}
                </h3>
                <p className="mt-2 max-w-prose font-['Figtree'] text-[14.5px] font-normal leading-[1.68] text-[#4A4A48]">
                  {item.description}
                </p>
              </motion.div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
