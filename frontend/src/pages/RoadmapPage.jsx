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
      'Data Structures & Algorithms (5 problems) and Java (5 problems) are currently published with sample and hidden test cases. The remaining 9 catalogue subjects are transparently marked Coming Soon.',
  },
];

const HOW_IT_WORKS = [
  {
    label: 'Supported Languages',
    detail:
      'The coding workspace supports Java, C, C++, Python, and JavaScript. Sandbox execution is backed by OnlineCompiler.io (Judge0-compatible REST integration) and remains disabled in public showcase mode until final activation.',
  },
  {
    label: 'Run vs. Submit',
    detail:
      'Run Code evaluates your source code solely against visible sample test cases without creating submissions or awarding XP. Submit Solution evaluates all sample and hidden test cases server-side; hidden test inputs and expected outputs are never sent to the browser.',
  },
  {
    label: 'XP & First-Solve Integrity',
    detail:
      'Solved problems award XP once on your first Accepted submission (Easy: 10 XP, Medium: 20 XP, Hard: 30 XP). Re-submitting an already solved problem or failing test cases awards 0 additional XP, enforced by transactional database constraints.',
  },
  {
    label: 'Leaderboard Rankings',
    detail:
      'The public leaderboard displays active student accounts ranked by total earned XP in descending order, showing real solved counts from persisted accepted solves.',
  },
];

const UPCOMING_TRACKS = [
  {
    group: 'Console Coding Sets In Preparation',
    subjects: ['C Programming', 'C++ Programming', 'Python', 'JavaScript'],
    note: 'Uses the existing console stdin/stdout sandbox once curated problems and hidden test suites are authored and verified.',
  },
  {
    group: 'Specialized Evaluators Needed Later',
    subjects: ['HTML', 'CSS', 'DBMS', 'Operating Systems', 'Computer Networks'],
    note: 'Intentionally marked Coming Soon rather than routed through stdin/stdout judging; Web DOM previews, isolated SQL runners, or conceptual labs will be added in dedicated stages.',
  },
];

const DEVELOPMENT_ROADMAP = [
  {
    status: 'Completed',
    title: 'Core Foundation, Auth, Submissions & Hardening',
    detail:
      'TiDB Cloud schema migrations (V1–V5), BCrypt + stateless JWT auth with active-account checks, Bucket4j rate limits, real profile statistics, public leaderboard, and OnlineCompiler.io integration + H2 SQL tests.',
  },
  {
    status: 'Current Stage',
    title: 'Product Accuracy, Documentation & Mobile Polish',
    detail:
      'Live catalogue metrics, honest Coming Soon labels, updated About/Roadmap, Trust/FAQ pages, and route-level bundle splitting for mobile networks.',
  },
  {
    status: 'Next Milestones',
    title: 'Controlled Activation, Content Growth & Self-Service Recovery',
    detail:
      'Rotating and provisioning sandbox execution keys, expanding verified C/C++/Python/JS problem sets, adding email-backed password reset, and end-to-end live browser testing.',
  },
];

export default function RoadmapPage() {
  return (
    <div className="space-y-12 sm:space-y-14">
      <div className="flex flex-col gap-5 border-b border-[#D9D5CB] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#D8785B]">
            About &amp; Product Roadmap
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#20283D] sm:text-4xl lg:text-5xl">
            How CodeArena Works
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#20283D]/75 sm:text-base">
            An honest overview of what is live on CodeArena today, how submissions and XP
            work, and which subject tracks are still in development.
          </p>
        </div>

        <Link
          to="/home"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start border border-[#D9D5CB] bg-white px-4 py-2 text-sm font-medium text-[#20283D] transition-colors duration-150 hover:border-[#4059C7] hover:text-[#4059C7]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Explore Subjects</span>
        </Link>
      </div>

      {/* Platform Pillars */}
      <section aria-labelledby="pillars-heading" className="space-y-4">
        <h2
          id="pillars-heading"
          className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#20283D]/60"
        >
          Platform Overview
        </h2>

        <div className="grid grid-cols-1 border border-[#D9D5CB] bg-white md:grid-cols-3">
          {PLATFORM_PILLARS.map((item, idx) => (
            <div
              key={item.title}
              className={[
                'p-6',
                idx !== 0 ? 'border-t border-[#D9D5CB] md:border-t-0 md:border-l' : '',
              ].join(' ')}
            >
              <span className="font-mono text-xs text-[#4059C7]">{item.index}</span>
              <h3 className="mt-2 font-serif text-xl font-semibold text-[#20283D]">
                {item.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#20283D]/80">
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
          className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#20283D]/60"
        >
          Languages, Execution &amp; Scoring
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {HOW_IT_WORKS.map((item) => (
            <div key={item.label} className="border border-[#D9D5CB] bg-white p-5">
              <h3 className="font-serif text-lg font-semibold text-[#20283D]">
                {item.label}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#20283D]/80">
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
          className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#20283D]/60"
        >
          Coming Soon Disciplines
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {UPCOMING_TRACKS.map((group) => (
            <div key={group.group} className="border border-[#D9D5CB] bg-white p-6">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#D8785B]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{group.group}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {group.subjects.map((subject) => (
                  <span
                    key={subject}
                    className="border border-[#D9D5CB] bg-[#F2EFE7] px-2.5 py-1 font-mono text-xs text-[#20283D]"
                  >
                    {subject}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#20283D]/75">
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
          className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#20283D]/60"
        >
          Development Roadmap
        </h2>

        <div className="divide-y divide-[#D9D5CB] border border-[#D9D5CB] bg-white">
          {DEVELOPMENT_ROADMAP.map((stage) => (
            <div
              key={stage.title}
              className="grid grid-cols-1 gap-4 p-6 lg:grid-cols-12"
            >
              <div className="lg:col-span-4">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-[#4059C7]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{stage.status}</span>
                </span>
                <h3 className="mt-1.5 font-serif text-xl font-semibold text-[#20283D]">
                  {stage.title}
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-[#20283D]/80 lg:col-span-8">
                {stage.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Related Links */}
      <section className="flex flex-wrap items-center justify-between gap-4 border border-[#D9D5CB] bg-white p-5">
        <p className="text-xs text-[#20283D]/75">
          Have questions about XP rules, execution behavior, or data handling?
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/faq"
            className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#D9D5CB] bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-semibold text-[#20283D] hover:border-[#4059C7] hover:text-[#4059C7]"
          >
            <span>Help &amp; FAQ</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/privacy"
            className="inline-flex min-h-[38px] items-center border border-[#D9D5CB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#20283D] hover:border-[#4059C7] hover:text-[#4059C7]"
          >
            Privacy Policy
          </Link>
        </div>
      </section>
    </div>
  );
}
