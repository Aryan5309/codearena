import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Clock,
  Code2,
  RefreshCw,
  Zap,
} from 'lucide-react';
import BackendStatusPanel from '../components/BackendStatusPanel';
import SubjectIllustration from '../components/SubjectIllustration';
import {
  fetchSubjectProblems,
  fetchSubjects,
} from '../services/catalogService';
import { fetchLeaderboard } from '../services/leaderboardService';
import {
  buildCategoryFilters,
  computeSubjectTotals,
  filterSubjects,
  getProblemWorkspacePath,
  getSubjectSupportMeta,
} from '../utils/catalogUtils';
import { getInitials } from '../utils/profileUtils';

const SUBJECT_ACCENTS = {
  java: { primary: '#20283D', secondary: '#D8785B' },
  dsa: { primary: '#4059C7', secondary: '#D8785B' },
  python: { primary: '#D8785B', secondary: '#20283D' },
  c: { primary: '#20283D', secondary: '#4059C7' },
  cpp: { primary: '#4059C7', secondary: '#20283D' },
  html: { primary: '#D8785B', secondary: '#4059C7' },
  css: { primary: '#4059C7', secondary: '#D9D5CB' },
  javascript: { primary: '#20283D', secondary: '#D8785B' },
  dbms: { primary: '#4059C7', secondary: '#D8785B' },
  os: { primary: '#D8785B', secondary: '#20283D' },
  'computer-networks': { primary: '#20283D', secondary: '#4059C7' },
};

function getIllustrationKey(slug) {
  return slug === 'computer-networks' ? 'cn' : slug;
}

export default function LandingPage() {
  const [subjects, setSubjects] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [subjectsError, setSubjectsError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Subjects');

  const [featuredProblem, setFeaturedProblem] = useState(null);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [featuredError, setFeaturedError] = useState('');

  const [leaderboardEntries, setLeaderboardEntries] = useState([]);
  const [leaderboardTotal, setLeaderboardTotal] = useState(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState('');

  useEffect(() => {
    let active = true;

    fetchSubjects()
      .then((list) => {
        if (!active) return;
        setSubjects(list);
        setSubjectsError('');

        const firstActiveSubject = list.find(
          (item) => typeof item.publishedProblemCount === 'number' && item.publishedProblemCount > 0,
        );
        const targetSlug = firstActiveSubject?.slug || 'dsa';
        return fetchSubjectProblems(targetSlug, 'ALL')
          .then((problems) => {
            if (!active) return;
            setFeaturedProblem(Array.isArray(problems) && problems.length > 0 ? problems[0] : null);
            setFeaturedError('');
          })
          .catch((error) => {
            if (!active) return;
            setFeaturedProblem(null);
            setFeaturedError(error?.message || 'Unable to load featured challenge right now.');
          });
      })
      .catch((error) => {
        if (!active) return;
        setSubjects([]);
        setSubjectsError(error?.message || 'Unable to load subjects from backend.');
        setFeaturedProblem(null);
        setFeaturedError('Featured problem unavailable while backend catalogue is offline.');
      })
      .finally(() => {
        if (active) {
          setSubjectsLoading(false);
          setFeaturedLoading(false);
        }
      });

    fetchLeaderboard({ page: 0, size: 5 })
      .then((data) => {
        if (!active) return;
        setLeaderboardEntries(Array.isArray(data?.items) ? data.items : []);
        setLeaderboardTotal(
          typeof data?.totalElements === 'number' ? data.totalElements : null,
        );
        setLeaderboardError('');
      })
      .catch((error) => {
        if (!active) return;
        setLeaderboardEntries([]);
        setLeaderboardTotal(null);
        setLeaderboardError(
          error?.response?.data?.message || 'Unable to load leaderboard right now.',
        );
      })
      .finally(() => {
        if (active) setLeaderboardLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleRetryCatalog = async () => {
    setSubjectsLoading(true);
    setFeaturedLoading(true);
    setSubjectsError('');
    setFeaturedError('');
    try {
      const list = await fetchSubjects();
      setSubjects(list);
      const firstReady = list.find(
        (item) => typeof item.publishedProblemCount === 'number' && item.publishedProblemCount > 0,
      );
      const problems = await fetchSubjectProblems(firstReady?.slug || 'dsa', 'ALL');
      setFeaturedProblem(Array.isArray(problems) && problems.length > 0 ? problems[0] : null);
    } catch (error) {
      setSubjects([]);
      setFeaturedProblem(null);
      const msg = error?.message || 'Unable to load subjects right now.';
      setSubjectsError(msg);
      setFeaturedError(msg);
    } finally {
      setSubjectsLoading(false);
      setFeaturedLoading(false);
    }
  };

  const handleRetryLeaderboard = async () => {
    setLeaderboardLoading(true);
    setLeaderboardError('');
    try {
      const data = await fetchLeaderboard({ page: 0, size: 5 });
      setLeaderboardEntries(Array.isArray(data?.items) ? data.items : []);
      setLeaderboardTotal(
        typeof data?.totalElements === 'number' ? data.totalElements : null,
      );
    } catch (error) {
      setLeaderboardEntries([]);
      setLeaderboardTotal(null);
      setLeaderboardError(
        error?.response?.data?.message || 'Unable to load leaderboard right now.',
      );
    } finally {
      setLeaderboardLoading(false);
    }
  };

  const categoryFilters = useMemo(() => buildCategoryFilters(subjects), [subjects]);
  const effectiveCategory = categoryFilters.includes(selectedCategory)
    ? selectedCategory
    : 'All Subjects';
  const filteredDomains = useMemo(
    () => filterSubjects(subjects, '', effectiveCategory),
    [subjects, effectiveCategory],
  );
  const totals = useMemo(() => computeSubjectTotals(subjects), [subjects]);

  return (
    <div className="space-y-14 sm:space-y-20">
      {/* 1. Architectural Hero with Complete CodeArena Logo Centerpiece */}
      <section aria-labelledby="hero-heading" className="pt-2 sm:pt-6">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Editorial Copy & CTAs */}
          <div className="order-2 lg:order-1 lg:col-span-6">
            <div className="inline-flex items-center gap-2 border border-[#D9D5CB] bg-white px-3 py-1.5">
              <span className="h-1.5 w-1.5 bg-[#D8785B]" aria-hidden="true" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#20283D]/75">
                For College Students &amp; Learners
              </span>
            </div>

            <h1
              id="hero-heading"
              className="mt-6 font-serif text-4xl leading-[1.06] font-semibold tracking-[-0.02em] text-[#20283D] sm:text-5xl lg:text-[3.5rem]"
            >
              One Arena.
              <br />
              <span className="font-normal italic text-[#4059C7]">
                Every Discipline.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#20283D]/80 sm:text-lg">
              Focused multi-subject coding practice for college learners. Start with
              curated DSA and Java challenges today while additional language and CS tracks
              roll out progressively.
            </p>

            {/* Live Catalog Summary Strip — Strictly Backed by Real API Totals */}
            <dl
              aria-label="Live platform overview"
              className="mt-6 grid grid-cols-3 divide-x divide-[#D9D5CB] border border-[#D9D5CB] bg-white"
            >
              <div className="px-3 py-2.5 sm:px-4">
                <dt className="font-mono text-[10px] uppercase tracking-wider text-[#20283D]/60">
                  Subjects
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-[#20283D] sm:text-base">
                  {subjectsLoading ? '...' : subjectsError ? '--' : totals.totalSubjects}
                </dd>
              </div>
              <div className="px-3 py-2.5 sm:px-4">
                <dt className="font-mono text-[10px] uppercase tracking-wider text-[#20283D]/60">
                  Live Problems
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-[#4059C7] sm:text-base">
                  {subjectsLoading ? '...' : subjectsError ? '--' : totals.totalProblems}
                </dd>
              </div>
              <div className="px-3 py-2.5 sm:px-4">
                <dt className="font-mono text-[10px] uppercase tracking-wider text-[#20283D]/60">
                  Students
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-[#20283D] sm:text-base">
                  {leaderboardLoading ? '...' : leaderboardTotal ?? '--'}
                </dd>
              </div>
            </dl>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href="#domains"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#4059C7] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#20283D]"
              >
                <span>Explore Subjects</span>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>

              <Link
                to="/home"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-[#20283D]/25 bg-white px-6 py-3 text-sm font-semibold text-[#20283D] transition-colors hover:border-[#4059C7] hover:text-[#4059C7]"
              >
                <span>Open Catalogue</span>
                <ArrowRight className="h-4 w-4 text-[#D8785B]" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right / Top Mobile: Prominent Complete CodeArena Logo */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <div className="flex items-center justify-center border border-[#D9D5CB] bg-white px-6 py-10 sm:px-10 sm:py-14 lg:px-12 lg:py-16">
              <img
                src="/logo-wordmark.svg"
                alt="CodeArena multi-subject coding arena logo featuring an isometric 3D C emblem and code brackets"
                className="h-auto w-full max-w-[300px] object-contain sm:max-w-[420px] lg:max-w-[500px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Live Backend Connection Status */}
      <BackendStatusPanel />

      {/* 2. Live Subject Domains Section */}
      <section id="domains" aria-labelledby="domains-heading" className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#D8785B]">
              Multi-Subject Curriculum
            </p>
            <h2
              id="domains-heading"
              className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#20283D] sm:text-3xl"
            >
              Choose Your Domain
            </h2>
            {!subjectsLoading && !subjectsError && (
              <p className="mt-1 text-xs text-[#20283D]/70">
                {totals.readySubjectsCount} ready to practice now ({totals.totalProblems} live
                problems) · {totals.comingSoonSubjectsCount} tracks coming soon
              </p>
            )}
          </div>

          {/* Filter Pills */}
          {categoryFilters.length > 1 && (
            <div
              role="tablist"
              aria-label="Filter subject domains"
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
                    onClick={() => setSelectedCategory(category)}
                    className={[
                      'min-h-[40px] border px-3.5 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors',
                      isSelected
                        ? 'border-[#4059C7] bg-[#4059C7] font-medium text-white'
                        : 'border-[#D9D5CB] bg-white text-[#20283D]/75 hover:border-[#20283D] hover:text-[#20283D]',
                    ].join(' ')}
                  >
                    {category === 'All Subjects' ? 'All' : category}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {subjectsLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="h-48 animate-pulse border border-[#D9D5CB] bg-white p-5">
                <div className="h-3 w-20 bg-[#E6E0D6]" />
                <div className="mt-3 h-5 w-40 bg-[#E6E0D6]" />
                <div className="mt-4 h-3 w-full bg-[#EFECE6]" />
              </div>
            ))}
          </div>
        ) : subjectsError ? (
          <div role="alert" className="border border-[#FECACA] bg-white p-6 text-sm text-[#20283D]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#B91C1C]">Unable to load live subjects</p>
                  <p className="mt-1 text-xs text-[#20283D]/75">{subjectsError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRetryCatalog}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-2 border border-[#D9D5CB] bg-[#FAF7F2] px-4 py-2 text-xs font-semibold text-[#20283D] hover:border-[#4059C7] hover:text-[#4059C7]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        ) : filteredDomains.length === 0 ? (
          <div className="border border-[#D9D5CB] bg-white p-6 text-center text-sm text-[#20283D]/70">
            No active subjects available in this category yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredDomains.map((subject, idx) => {
              const palette = SUBJECT_ACCENTS[subject.slug] || {
                primary: '#20283D',
                secondary: '#D8785B',
              };
              const support = getSubjectSupportMeta(subject);
              const isFeatured = effectiveCategory === 'All Subjects' && idx === 0;

              return (
                <article
                  key={subject.id ?? subject.slug}
                  className={[
                    'group flex flex-col justify-between border bg-white transition-colors',
                    support.isReady
                      ? 'border-[#D9D5CB] hover:border-[#4059C7]'
                      : 'border-[#D9D5CB]/80 bg-[#FAF7F2]/60 hover:border-[#20283D]/40',
                    isFeatured ? 'sm:col-span-2' : '',
                  ].join(' ')}
                >
                  <div
                    aria-hidden="true"
                    className="h-[3px] w-full"
                    style={{ backgroundColor: support.isReady ? palette.primary : '#D9D5CB' }}
                  />

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#20283D]/55">
                          {subject.category}
                        </span>
                        <h3 className="mt-1.5 font-sans text-base font-semibold tracking-tight text-[#20283D]">
                          {subject.name}
                        </h3>
                      </div>

                      <div className="hidden shrink-0 border border-[#D9D5CB] bg-[#F2EFE7] p-1.5 sm:block">
                        <SubjectIllustration
                          subjectId={getIllustrationKey(subject.slug)}
                          primary={palette.primary}
                          secondary={palette.secondary}
                        />
                      </div>
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-[#20283D]/75">
                      {subject.description}
                    </p>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#D9D5CB] pt-3 text-xs">
                      {support.isReady ? (
                        <>
                          <span className="font-mono text-[11px] font-semibold text-[#047857]">
                            {support.problemCount}{' '}
                            {support.problemCount === 1 ? 'problem' : 'problems'} live
                          </span>
                          <span className="inline-flex items-center gap-1 border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#047857]">
                            <Zap className="h-3 w-3" aria-hidden="true" />
                            Active
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="font-mono text-[11px] text-[#20283D]/55">
                            No problems yet
                          </span>
                          <span className="inline-flex items-center gap-1 border border-[#D9D5CB] bg-[#F2EFE7] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#20283D]/70">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            Coming Soon
                          </span>
                        </>
                      )}
                    </div>

                    <Link
                      to={`/subjects/${encodeURIComponent(subject.slug)}`}
                      className={[
                        'mt-3 inline-flex min-h-[32px] items-center justify-between text-xs font-semibold transition-colors',
                        support.isReady
                          ? 'text-[#4059C7] hover:text-[#20283D]'
                          : 'text-[#20283D]/65 hover:text-[#4059C7]',
                      ].join(' ')}
                    >
                      <span>{support.isReady ? 'Start Practicing' : 'View Track Status'}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Lower Preview Strip: Live Featured Challenge + Real Leaderboard */}
      <section
        id="leaderboard"
        aria-label="Featured challenge and leaderboard preview"
        className="grid grid-cols-1 gap-6 border-t border-[#D9D5CB] pt-10 lg:grid-cols-12"
      >
        {/* Featured Published Problem */}
        <div className="border border-[#D9D5CB] bg-white p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#20283D]/60">
              Featured Challenge · Live Problem
            </span>
            {featuredProblem && (
              <span className="border border-[#D9D5CB] bg-[#F2EFE7] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#4059C7]">
                {featuredProblem.subjectName} · +{featuredProblem.xpReward} XP
              </span>
            )}
          </div>

          {featuredLoading ? (
            <p className="mt-5 font-mono text-xs text-[#20283D]/65">
              Loading featured problem...
            </p>
          ) : featuredError ? (
            <p className="mt-5 text-xs text-[#B91C1C]">{featuredError}</p>
          ) : !featuredProblem ? (
            <p className="mt-5 text-xs text-[#20283D]/70">
              No published challenges available yet. Browse active subjects in the catalogue.
            </p>
          ) : (
            <>
              <div className="mt-5 flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#D9D5CB] bg-[#F2EFE7] text-[#D8785B]">
                  <Code2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-serif text-xl font-semibold text-[#20283D]">
                    {featuredProblem.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#20283D]/75">
                    Published {featuredProblem.subjectName} challenge. Open the workspace to
                    read constraints, inspect sample test cases, and prepare your solution.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#D9D5CB] pt-4">
                <span className="font-mono text-xs text-[#20283D]/70">
                  Difficulty: {featuredProblem.difficulty}
                </span>
                <Link
                  to={getProblemWorkspacePath(featuredProblem.slug)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#4059C7] hover:text-[#20283D]"
                >
                  <span>Open Workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Live Leaderboard */}
        <div className="border border-[#D9D5CB] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#20283D]/60">
              Leaderboard
            </span>
            <span className="font-mono text-[11px] text-[#D8785B]">
              Top Students{leaderboardTotal != null ? ` (${leaderboardTotal} ranked)` : ''}
            </span>
          </div>

          {leaderboardLoading ? (
            <p className="mt-5 font-mono text-xs text-[#20283D]/65">
              Loading standings...
            </p>
          ) : leaderboardError ? (
            <div className="mt-5 space-y-2.5 text-xs text-[#B91C1C]">
              <p>{leaderboardError}</p>
              <button
                type="button"
                onClick={handleRetryLeaderboard}
                className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#D9D5CB] bg-[#FAF7F2] px-3 py-1 font-semibold text-[#20283D]"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : leaderboardEntries.length === 0 ? (
            <p className="mt-5 text-xs text-[#20283D]/70">
              No active student standings recorded yet.
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-[#D9D5CB]">
              {leaderboardEntries.map((entry) => (
                <li
                  key={entry.username}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-6 font-mono text-xs font-semibold text-[#20283D]/55">
                      {String(entry.rank).padStart(2, '0')}
                    </span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#20283D] font-mono text-xs font-semibold text-[#F2EFE7]">
                      {getInitials(entry.fullName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#20283D]">
                        {entry.fullName}
                      </p>
                      <p className="truncate font-mono text-xs text-[#20283D]/60">
                        @{entry.username} · {entry.solvedCount} solved
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 font-mono text-xs font-semibold text-[#4059C7]">
                    {entry.totalXp} XP
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
