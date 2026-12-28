import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Home,
  RefreshCw,
  Search,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { fetchSubjects } from '../services/catalogService';
import { fetchMyStats } from '../services/profileService';
import {
  buildCategoryFilters,
  computeSubjectTotals,
  filterSubjects,
  getSubjectSupportMeta,
} from '../utils/catalogUtils';
import SubjectIllustration from '../components/SubjectIllustration';
import LoadingLines from '../components/ui/LoadingLines';

function getIllustrationKey(slug) {
  return slug === 'computer-networks' ? 'cn' : slug;
}

export default function HomePage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const location = useLocation();
  const [welcomeMessage, setWelcomeMessage] = useState(
    () => (typeof location.state?.welcomeMessage === 'string' ? location.state.welcomeMessage : ''),
  );

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All Subjects');
  const [profileStats, setProfileStats] = useState(null);

  useEffect(() => {
    let active = true;

    fetchSubjects()
      .then((data) => {
        if (!active) return;
        setSubjects(data);
        setErrorMessage('');
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(error.message || 'Unable to load subjects right now.');
        setSubjects([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }
    let active = true;
    fetchMyStats()
      .then((data) => {
        if (active) setProfileStats(data);
      })
      .catch(() => {
        // Optional header summary pill; auth user XP already provides baseline.
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleRetry = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await fetchSubjects();
      setSubjects(data);
    } catch (error) {
      setErrorMessage(error.message || 'Unable to load subjects right now.');
      setSubjects([]);
    } finally {
      setLoading(false);
    }
  };

  const categoryFilters = useMemo(() => buildCategoryFilters(subjects), [subjects]);

  const effectiveCategory = categoryFilters.includes(activeCategory)
    ? activeCategory
    : 'All Subjects';

  const filteredSubjects = useMemo(
    () => filterSubjects(subjects, searchQuery, effectiveCategory),
    [subjects, searchQuery, effectiveCategory],
  );
  const subjectTotals = useMemo(() => computeSubjectTotals(subjects), [subjects]);

  const totalXp = profileStats?.totalXp ?? (typeof user?.totalXp === 'number' ? user.totalXp : 0);
  const solvedCount = isAuthenticated ? profileStats?.solvedCount ?? null : null;
  const level = Math.floor(totalXp / 500) + 1;
  const nextLevelXp = level * 500;
  const xpPercent = Math.min(100, Math.round(((totalXp % 500) / 500) * 100));

  const resetFilters = () => {
    setSearchQuery('');
    setActiveCategory('All Subjects');
  };

  return (
    <div className="space-y-8 pb-20 md:pb-6">
      {welcomeMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span className="font-medium">{welcomeMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setWelcomeMessage('')}
            className="text-xs font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      )}
      {/* Page Header: Display H1 + Subtitle + Inline Student XP / Solved Pill */}
      <section
        aria-labelledby="catalog-heading"
        className="space-y-4 border-b border-[#E6E0D6] pb-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow-label text-[#D95D24]">
              Curriculum Browser
            </p>
            <h1
              id="catalog-heading"
              className="mt-1.5 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-[36px]"
            >
              Subject Catalogue
            </h1>
            <p className="mt-2 max-w-prose font-sans text-[15px] font-normal leading-[1.68] text-[#44403C] sm:text-base">
              Choose a domain to explore curated problems, filter by difficulty, and launch the coding workspace.
            </p>
          </div>

          {/* Inline Student Summary Pill */}
          {authLoading ? (
            <div className="inline-flex min-h-[40px] items-center rounded-lg border border-[#E6E0D6] bg-white px-3.5 py-2 font-mono text-xs text-[#57534E]">
              Checking session...
            </div>
          ) : isAuthenticated && user ? (
            <Link
              to="/profile"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2.5 self-start rounded-lg border border-[#E6E0D6] bg-white px-3.5 py-2 font-mono text-xs font-medium tabular-nums text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] sm:self-auto"
            >
              <Zap className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
              <span>{totalXp} XP</span>
              {solvedCount != null && (
                <>
                  <span className="text-[#E6E0D6]" aria-hidden="true">|</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {solvedCount} Solved
                  </span>
                </>
              )}
              <span className="text-[#E6E0D6]" aria-hidden="true">|</span>
              <span className="text-[#57534E]">L{level}</span>
            </Link>
          ) : (
            <Link
              to="/auth"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center self-start rounded-lg bg-[#D95D24] px-5 py-3 text-sm font-medium text-white transition-colors duration-200 hover:bg-[#C2410C] sm:self-auto"
            >
              Sign In to Track XP
            </Link>
          )}
        </div>

        {/* Authenticated Level Progress Bar */}
        {!authLoading && isAuthenticated && user && (
          <div className="rounded-lg border border-[#E6E0D6] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#18181B]">
                Welcome back, <span className="font-semibold">{user.fullName}</span> · Level {level}
              </span>
              <span className="font-mono text-xs font-medium tabular-nums text-[#57534E]">
                {totalXp} / {nextLevelXp} XP
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EFECE6]">
              <div
                className="h-full rounded-full bg-[#D95D24] transition-all duration-300"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Main Layout: Subject Catalogue + Quick Access Sidebar */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <section
          id="domains"
          aria-label="Subjects list"
          className="min-w-0 scroll-mt-24 space-y-5 lg:col-span-8"
        >
          {/* Search + Totals */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]"
                aria-hidden="true"
              />
              <input
                id="home-subject-search"
                name="subjectSearch"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subjects or topics..."
                aria-label="Search subjects"
                className="min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-white pr-4 pl-10 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
              />
            </div>

            {!loading && !errorMessage && (
              <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-[#57534E]">
                {filteredSubjects.length} shown · {subjectTotals.readySubjectsCount} active ·{' '}
                {subjectTotals.totalProblems} problems
              </span>
            )}
          </div>

          {/* Horizontal Scrollable Pill Bar on Mobile / Wrapped on Desktop */}
          <div className="relative">
          <div
            role="tablist"
            aria-label="Filter subjects by category"
            className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 pr-6 sm:flex-wrap sm:overflow-visible sm:pr-0"
          >
            {categoryFilters.map((category) => {
              const isSelected = effectiveCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(category)}
                  className={[
                    'relative inline-flex min-h-[44px] shrink-0 items-center overflow-hidden rounded-lg border px-4 py-2 font-mono text-xs font-medium transition-colors duration-200',
                    isSelected
                      ? 'border-[#18181B] bg-[#18181B] text-white'
                      : 'border-[#E6E0D6] bg-white text-[#57534E] hover:border-[#18181B] hover:text-[#18181B]',
                  ].join(' ')}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="catalogueCategoryPill"
                      layoutDependency={effectiveCategory}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-[#18181B]"
                    />
                  )}
                  <span className="relative z-10">{category}</span>
                </button>
              );
            })}
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 bottom-1 w-8 bg-gradient-to-l from-[#FAF7F2] to-transparent sm:hidden"
          />
          </div>

          {/* Loading, Error, Empty, and Subject Cards */}
          {loading ? (
            <div
              aria-label="Loading subjects"
              className="rounded-xl border border-[#E6E0D6] bg-white py-6"
            >
              <LoadingLines text="Loading" subtext="Preparing arena subjects..." />
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-white p-6 text-sm text-[#18181B]"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
                <div className="space-y-3">
                  <div>
                    <p className="font-semibold text-rose-800">Could not load subjects</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#57534E]">{errorMessage}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                </div>
              </div>
            </div>
          ) : subjects.length === 0 ? (
            <div className="rounded-lg border border-[#E6E0D6] bg-white p-6 text-center text-sm text-[#57534E]">
              No active subjects are available in the catalogue yet.
            </div>
          ) : filteredSubjects.length === 0 ? (
            <div className="space-y-3 rounded-lg border border-[#E6E0D6] bg-white p-6 text-center">
              <p className="text-sm text-[#57534E]">
                No subjects match your current search or category filter.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filteredSubjects.map((subject) => {
                const support = getSubjectSupportMeta(subject);
                return (
                  <Link
                    key={subject.id ?? subject.slug}
                    to={`/subjects/${encodeURIComponent(subject.slug)}`}
                    className={[
                      'group flex flex-col justify-between rounded-lg border p-5 transition-colors duration-200 focus:border-[#D95D24] focus:outline-none',
                      support.isReady
                        ? 'border-[#E6E0D6] bg-white hover:border-[#D95D24]'
                        : 'border-[#E6E0D6] bg-[#FDFBF7] hover:border-[#18181B]/40',
                    ].join(' ')}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="eyebrow-label text-[#D95D24]">
                            {subject.category}
                          </span>
                          <h2 className="mt-1 font-display text-[18px] font-semibold leading-snug tracking-[-0.02em] text-[#18181B] transition-colors duration-200 group-hover:text-[#D95D24] sm:text-[19px]">
                            {subject.name}
                          </h2>
                        </div>

                        <div className="hidden shrink-0 rounded border border-[#E6E0D6] bg-[#FAF7F2] p-1.5 sm:block">
                          <SubjectIllustration
                            subjectId={getIllustrationKey(subject.slug)}
                            primary="#18181B"
                            secondary="#D95D24"
                          />
                        </div>
                      </div>

                      <p className="mt-2.5 max-w-prose font-sans text-[14px] font-normal leading-[1.65] text-[#44403C]">
                        {subject.description}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#E6E0D6] pt-3">
                      {support.isReady ? (
                        <span className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-emerald-800">
                          {support.problemCount}{' '}
                          {support.problemCount === 1 ? 'Problem' : 'Problems'}
                        </span>
                      ) : (
                        <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-0.5 font-mono text-xs font-medium uppercase tracking-wider text-[#57534E]">
                          Coming Soon
                        </span>
                      )}

                      <span className="inline-flex min-h-[32px] items-center gap-1.5 text-xs font-medium text-[#D95D24] transition-colors duration-200 group-hover:text-[#18181B]">
                        <span>{support.isReady ? 'Explore Problems' : 'Track Status'}</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Sidebar: Direct Subject Access */}
        <aside aria-labelledby="quick-access-heading" className="space-y-3 lg:col-span-4">
          <h2
            id="quick-access-heading"
            className="font-display text-lg font-bold tracking-[-0.015em] text-[#18181B]"
          >
            Direct Subject Access
          </h2>

          <div className="rounded-lg border border-[#E6E0D6] bg-white p-5">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#D95D24]">
              Live Catalogue
            </p>
            <p className="mt-2 font-sans text-xs leading-[1.65] text-[#57534E]">
              Select any active track to explore problems, filter by difficulty, and start solving in the workspace.
            </p>

            {subjects.length > 0 && (
              <ul className="mt-4 divide-y divide-[#E6E0D6] border-t border-[#E6E0D6]">
                {subjects
                  .filter((item) => item.publishedProblemCount > 0)
                  .slice(0, 4)
                  .map((subject) => (
                    <li key={subject.slug}>
                      <Link
                        to={`/subjects/${encodeURIComponent(subject.slug)}`}
                        className="flex min-h-[44px] items-center justify-between py-2.5 text-xs font-semibold text-[#18181B] transition-colors duration-200 hover:text-[#D95D24]"
                      >
                        <span className="truncate">{subject.name}</span>
                        <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-[#D95D24]">
                          <span>{subject.publishedProblemCount}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E6E0D6] bg-[#FAF7F2]/95 backdrop-blur-sm md:hidden"
      >
        <div className="grid grid-cols-4">
          <Link
            to="/home"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#D95D24]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Home</span>
          </Link>
          <Link
            to="/home#domains"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#57534E]"
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>Subjects</span>
          </Link>
          <Link
            to="/leaderboard"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#57534E]"
          >
            <Trophy className="h-4 w-4" aria-hidden="true" />
            <span>Leaderboard</span>
          </Link>
          <Link
            to="/profile"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#57534E]"
          >
            <User className="h-4 w-4" aria-hidden="true" />
            <span>Profile</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
