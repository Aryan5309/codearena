import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock } from 'lucide-react';

const PLATFORM_PILLARS = [
  {
    index: '01',
    title: 'What CodeArena Is',
    detail:
      'CodeArena is a multi-subject coding practice platform designed for college learners. It combines subject discovery, problem statements, a responsive CodeMirror workspace, submission history tracking, and an XP-based student leaderboard.',
  },
  {
    index: '02',
    title: 'Who It Is For',
    detail:
      'Built primarily for B.Tech, CS, and engineering students strengthening programming fundamentals, data structures, and problem-solving consistency across desktop and Android mobile screens.',
  },
  {
    index: '03',
    title: 'Active Subjects Today',
    detail:
      'All 11 core computer science subjects are published on CodeArena—spanning DSA, Java, C, C++, Python, JavaScript, HTML, CSS, DBMS, Operating Systems, and Computer Networks—with curated problems, topic MCQs, and practical HTML/CSS exercises.',
  },
];

const HOW_IT_WORKS = [
  {
    label: 'Supported Languages',
    detail:
      'The coding workspace supports Java, C, C++, Python, and JavaScript with syntax highlighting and starter templates for every problem.',
  },
  {
    label: 'Run vs. Submit',
    detail:
      'Run Code tests your code against the visible sample cases without saving an attempt or changing your XP. Submit Solution checks all sample and hidden test cases to verify your solution.',
  },
  {
    label: 'XP & First-Solve Integrity',
    detail:
      'Solved problems award XP once on your first Accepted solution (Easy: 10 XP, Medium: 20 XP, Hard: 35 XP). Re-submitting an already solved problem or failing test cases awards 0 additional XP.',
  },
  {
    label: 'Leaderboard Rankings',
    detail:
      'The public leaderboard displays active student accounts ranked by total earned XP in descending order, showing verified solved counts.',
  },
];

const UPCOMING_TRACKS = [
  {
    group: 'Live Sandboxed Tracks',
    subjects: ['DSA', 'Java', 'C', 'C++', 'Python', 'JavaScript', 'HTML', 'CSS', 'OS', 'Computer Networks'],
    note: 'Published coding problems, practical HTML/CSS live-preview exercises, and topic-wise MCQs are live across these tracks.',
  },
  {
    group: 'Isolated Sandbox In Progress',
    subjects: ['Interactive SQL Execution (DBMS)'],
    note: 'DBMS coding problems, MCQs, and SQL challenge schemas are live; arbitrary student SQL execution stays safely disabled until the isolated SQL sandbox is deployed.',
  },
];

const DEVELOPMENT_ROADMAP = [
  {
    status: 'Completed',
    title: 'Multi-Subject Bank, Auth, Submissions & Rankings',
    detail:
      '11 active subjects, student accounts with rotating refresh sessions and email OTP password reset, sandboxed HTML/CSS previews, durable submission queueing, topic MCQs, and the live student leaderboard.',
  },
  {
    status: 'Current Stage',
    title: 'Global Launch Audit & Polish',
    detail:
      'Security hardening, responsive layout polish across mobile and desktop viewports, accessibility improvements, and production readiness checks.',
  },
  {
    status: 'Next Milestones',
    title: 'Isolated SQL Sandbox Rollout',
    detail:
      'Deploying the dedicated, network-isolated sql-runner container so DBMS SQL challenges support live query execution safely.',
  },
];

export default function RoadmapPage() {
  return (
    <div className="space-y-12 sm:space-y-14">
      <div className="flex flex-col gap-5 border-b border-[#E6E0D6] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow-label text-[#D95D24]">
            About &amp; Product Roadmap
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-[1.1] tracking-[-0.03em] text-[#18181B] sm:text-4xl lg:text-[44px]">
            How CodeArena Works
          </h1>
          <p className="mt-3 max-w-2xl font-sans text-[15px] leading-[1.7] text-[#44403C] sm:text-base">
            An honest overview of what is live on CodeArena today, how submissions and XP
            work, and which subject tracks are still in development.
          </p>
        </div>

        <Link
          to="/home"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-[#E6E0D6] bg-white px-4 py-2 text-sm font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Explore Subjects</span>
        </Link>
      </div>

      {/* Platform Pillars */}
      <section aria-labelledby="pillars-heading" className="space-y-4">
        <h2
          id="pillars-heading"
          className="eyebrow-label text-[#57534E]"
        >
          Platform Overview
        </h2>

        <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-[#E6E0D6] bg-white md:grid-cols-3">
          {PLATFORM_PILLARS.map((item, idx) => (
            <div
              key={item.title}
              className={[
                'p-6',
                idx !== 0 ? 'border-t border-[#E6E0D6] md:border-t-0 md:border-l' : '',
              ].join(' ')}
            >
              <span className="font-mono text-xs font-semibold tracking-wider text-[#D95D24]">{item.index}</span>
              <h3 className="mt-2 font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
                {item.title}
              </h3>
              <p className="mt-3 font-sans text-[14.5px] leading-[1.7] text-[#44403C]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Judging, XP & Leaderboard Rules */}
      <section aria-labelledby="mechanics-heading" className="space-y-4">
        <h2
          id="mechanics-heading"
          className="eyebrow-label text-[#57534E]"
        >
          Languages, Execution &amp; Scoring
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {HOW_IT_WORKS.map((item) => (
            <div key={item.label} className="rounded-xl border border-[#E6E0D6] bg-white p-6">
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#18181B]">
                {item.label}
              </h3>
              <p className="mt-2 font-sans text-[14.5px] leading-[1.7] text-[#44403C]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Subjects Coming Soon */}
      <section aria-labelledby="upcoming-heading" className="space-y-4">
        <h2
          id="upcoming-heading"
          className="eyebrow-label text-[#57534E]"
        >
          Coming Soon Disciplines
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {UPCOMING_TRACKS.map((group) => (
            <div key={group.group} className="rounded-xl border border-[#E6E0D6] bg-white p-6">
              <div className="eyebrow-label flex items-center gap-2 text-[#D95D24]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{group.group}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {group.subjects.map((subject) => (
                  <span
                    key={subject}
                    className="rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-2.5 py-1 font-mono text-xs font-medium text-[#18181B]"
                  >
                    {subject}
                  </span>
                ))}
              </div>
              <p className="mt-3 font-sans text-[13.5px] leading-[1.65] text-[#57534E]">
                {group.note}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Realistic Development Roadmap */}
      <section aria-labelledby="roadmap-heading" className="space-y-4">
        <h2
          id="roadmap-heading"
          className="eyebrow-label text-[#57534E]"
        >
          Development Roadmap
        </h2>

        <div className="divide-y divide-[#E6E0D6] overflow-hidden rounded-xl border border-[#E6E0D6] bg-white">
          {DEVELOPMENT_ROADMAP.map((stage) => (
            <div
              key={stage.title}
              className="grid grid-cols-1 gap-4 p-6 lg:grid-cols-12"
            >
              <div className="lg:col-span-4">
                <span className="eyebrow-label inline-flex items-center gap-1.5 text-[#D95D24]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{stage.status}</span>
                </span>
                <h3 className="mt-1.5 font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B]">
                  {stage.title}
                </h3>
              </div>
              <p className="font-sans text-[14.5px] leading-[1.7] text-[#44403C] lg:col-span-8">
                {stage.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Related Links */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E6E0D6] bg-white p-5">
        <p className="font-sans text-[13.5px] text-[#57534E]">
          Have questions about XP rules, execution behavior, or data handling?
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/faq"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-semibold text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            <span>Help &amp; FAQ</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/privacy"
            className="inline-flex min-h-[38px] items-center rounded-lg border border-[#E6E0D6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
          >
            Privacy Policy
          </Link>
        </div>
      </section>
    </div>
  );
}
