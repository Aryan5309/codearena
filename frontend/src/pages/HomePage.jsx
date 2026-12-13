import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ClipboardList,
  Home,
  RefreshCw,
  Search,
  Trophy,
  User,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { fetchSubjects } from '../services/catalogService';
import {
  buildCategoryFilters,
  computeSubjectTotals,
  filterSubjects,
  getSubjectSupportMeta,
} from '../utils/catalogUtils';
import SubjectIllustration from '../components/SubjectIllustration';

function getIllustrationKey(slug) {
  return slug === 'computer-networks' ? 'cn' : slug;
}

export default function HomePage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All Subjects');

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

  const totalXp = typeof user?.totalXp === 'number' ? user.totalXp : 0;
  const level = Math.floor(totalXp / 500) + 1;
  const nextLevelXp = level * 500;
  const xpPercent = Math.min(100, Math.round(((totalXp % 500) / 500) * 100));

  const resetFilters = () => {
    setSearchQuery('');
    setActiveCategory('All Subjects');
  };

  return (
    <div className="space-y-8 pb-20 md:pb-4">
      {/* Learner Progress or Guest Banner */}
      <section
        aria-label="Learner summary"
        className="border border-[#D9D5CB] bg-white p-4 sm:p-5"
      >
        {authLoading ? (
          <p className="font-mono text-xs text-[#20283D]/70">Checking student session...</p>
        ) : isAuthenticated && user ? (
          <>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-[#20283D]">
                Welcome back, {user.fullName} · Level {level}
              </p>
              <p className="font-mono text-xs text-[#20283D]/70">
                {totalXp} / {nextLevelXp} XP
              </p>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EFECE6]">
              <div
                className="h-full rounded-full bg-[#4059C7] transition-all duration-300"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#20283D]">
                Explore CodeArena Subjects
              </p>
              <p className="mt-0.5 text-xs text-[#20283D]/70">
                Browse active subjects and problems freely. Sign in to track XP and submissions.
              </p>
            </div>
            <Link
              to="/auth"
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center bg-[#4059C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#20283D]"
            >
              Sign In
            </Link>
          </div>
        )}
      </section>

      {/* Main Layout: Catalog + Arena Sidebar on Desktop */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Subject Browser & Catalog */}
        <section
          aria-labelledby="catalog-heading"
          className="space-y-4 lg:col-span-8"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1
              id="catalog-heading"
              className="font-serif text-2xl font-semibold tracking-tight text-[#20283D] sm:text-3xl"
            >
              Subject Catalogue
            </h1>
            {!loading && !errorMessage && (
              <span className="font-mono text-xs text-[#20283D]/65">
                {filteredSubjects.length} shown · {subjectTotals.readySubjectsCount} active ·{' '}
                {subjectTotals.totalProblems} problems
              </span>
            )}
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#20283D]/50"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subjects by name, category, or topic..."
              aria-label="Search subjects"
              className="min-h-[44px] w-full border border-[#D9D5CB] bg-white pr-4 pl-10 text-sm text-[#20283D] placeholder:text-[#20283D]/50 focus:border-[#4059C7] focus:outline-none"
            />
          </div>

          {/* Category Filter Pills */}
          <div
            role="tablist"
            aria-label="Filter subjects by category"
            className="flex flex-wrap gap-2"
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
                    'min-h-[38px] border px-3.5 py-1.5 font-mono text-xs transition-colors',
                    isSelected
                      ? 'border-[#4059C7] bg-[#4059C7] font-medium text-white'
                      : 'border-[#D9D5CB] bg-white text-[#20283D]/75 hover:border-[#20283D] hover:text-[#20283D]',
                  ].join(' ')}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Loading, Error, Empty, and Subject Grid States */}
          {loading ? (
            <div
              aria-label="Loading subjects"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              {[1, 2, 3, 4].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-44 animate-pulse border border-[#D9D5CB] bg-white p-5"
                >
                  <div className="h-3 w-20 bg-[#E6E0D6]" />
                  <div className="mt-3 h-5 w-44 bg-[#E6E0D6]" />
                  <div className="mt-4 h-3 w-full bg-[#EFECE6]" />
                  <div className="mt-2 h-3 w-4/5 bg-[#EFECE6]" />
                </div>
              ))}
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="border border-[#FECACA] bg-white p-6 text-sm text-[#20283D]"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                <div className="space-y-3">
                  <div>
                    <p className="font-semibold text-[#B91C1C]">
                      Could not load subjects
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#20283D]/75">
                      {errorMessage}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex min-h-[40px] items-center gap-2 border border-[#D9D5CB] bg-[#FAF7F2] px-4 py-2 text-xs font-semibold text-[#20283D] transition-colors hover:border-[#4059C7] hover:text-[#4059C7]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                </div>
              </div>
            </div>
          ) : subjects.length === 0 ? (
            <div className="border border-[#D9D5CB] bg-white p-6 text-center text-sm text-[#20283D]/75">
              No active subjects are available in the catalogue yet.
            </div>
          ) : filteredSubjects.length === 0 ? (
            <div className="space-y-3 border border-[#D9D5CB] bg-white p-6 text-center">
              <p className="text-sm text-[#20283D]/80">
                No subjects match your current search or category filter.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[38px] items-center border border-[#D9D5CB] bg-[#FAF7F2] px-4 py-1.5 text-xs font-semibold text-[#20283D] transition-colors hover:border-[#4059C7] hover:text-[#4059C7]"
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
                      'group flex flex-col justify-between border bg-white p-5 transition-colors focus:border-[#4059C7] focus:outline-none',
                      support.isReady
                        ? 'border-[#D9D5CB] hover:border-[#4059C7]'
                        : 'border-[#D9D5CB]/80 bg-[#FAF7F2]/60 hover:border-[#20283D]/40',
                    ].join(' ')}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D8785B]">
                            {subject.category}
                          </span>
                          <h2 className="mt-1 font-sans text-base font-semibold tracking-tight text-[#20283D] group-hover:text-[#4059C7]">
                            {subject.name}
                          </h2>
                        </div>

                        <div className="hidden shrink-0 border border-[#D9D5CB] bg-[#F2EFE7] p-1.5 sm:block">
                          <SubjectIllustration
                            subjectId={getIllustrationKey(subject.slug)}
                            primary="#4059C7"
                            secondary="#D8785B"
                          />
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-[#20283D]/75">
                        {subject.description}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#D9D5CB] pt-3">
                      {support.isReady ? (
                        <span className="border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#047857]">
                          {support.problemCount}{' '}
                          {support.problemCount === 1 ? 'Problem' : 'Problems'}
                        </span>
                      ) : (
                        <span className="border border-[#D9D5CB] bg-[#F2EFE7] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#20283D]/70">
                          Coming Soon
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4059C7] group-hover:text-[#20283D]">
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

        {/* Right Sidebar: Quick Subject Access */}
        <aside aria-labelledby="quick-access-heading" className="space-y-3 lg:col-span-4">
          <h2
            id="quick-access-heading"
            className="font-serif text-xl font-semibold tracking-tight text-[#20283D]"
          >
            Direct Subject Access
          </h2>

          <div className="border border-[#D9D5CB] bg-white p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D8785B]">
              Live Catalogue
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#20283D]/75">
              Select any subject to inspect published challenges, filter by difficulty
              (EASY, MEDIUM, HARD), and launch the coding workspace.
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
                        className="flex min-h-[42px] items-center justify-between py-2.5 text-xs font-semibold text-[#20283D] transition-colors hover:text-[#4059C7]"
                      >
                        <span className="truncate">{subject.name}</span>
                        <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-[#4059C7]">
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
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#D9D5CB] bg-white md:hidden"
      >
        <div className="grid grid-cols-4">
          <Link
            to="/home"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#4059C7]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Home</span>
          </Link>
          <Link
            to="/#domains"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#20283D]/70"
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>Subjects</span>
          </Link>
          <Link
            to="/#leaderboard"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#20283D]/70"
          >
            <Trophy className="h-4 w-4" aria-hidden="true" />
            <span>Leaderboard</span>
          </Link>
          <Link
            to="/profile"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#20283D]/70"
          >
            <User className="h-4 w-4" aria-hidden="true" />
            <span>Profile</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
