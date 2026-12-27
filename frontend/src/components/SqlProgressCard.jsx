import { Link } from 'react-router-dom';
import { ArrowRight, Database } from 'lucide-react';
import { formatScorePercent } from '../utils/learningUtils';
import { buildXpCategoryBreakdown } from '../utils/sqlPracticeUtils';

/**
 * Compact SQL Practice progress and three-way XP breakdown card for the Student Profile.
 * Uses strictly real backend stats from ProfileStatsResponse; never fabricates records.
 */
export default function SqlProgressCard({ stats }) {
  const breakdown = buildXpCategoryBreakdown(stats);
  const sqlSolved = typeof stats?.sqlSolvedCount === 'number' ? stats.sqlSolvedCount : 0;
  const sqlSubmissions = typeof stats?.sqlSubmissionCount === 'number' ? stats.sqlSubmissionCount : 0;
  const sqlAccuracy = typeof stats?.sqlAccuracyPercent === 'number' ? stats.sqlAccuracyPercent : 0;

  return (
    <section className="rounded-2xl border border-[#E6E0D6] bg-white p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
          <h3 className="font-display text-base font-bold text-[#18181B]">
            SQL Progress & XP
          </h3>
        </div>
        <Link
          to="/subjects/dbms/sql-practice"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#D95D24] hover:underline"
        >
          <span>SQL Practice</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Category-separated XP breakdown */}
      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { label: 'Coding XP', value: `${breakdown.codingXp} XP`, tone: 'text-[#18181B]' },
          { label: 'MCQ XP', value: `${breakdown.mcqXp} XP`, tone: 'text-[#18181B]' },
          { label: 'SQL XP', value: `${breakdown.sqlXp} XP`, tone: 'text-[#D95D24]' },
          { label: 'Total XP', value: `${breakdown.totalXp} XP`, tone: 'text-[#18181B]' },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#E6E0D6] bg-[#FAF7F2] p-2.5">
            <p className={`font-mono text-sm font-bold tabular-nums ${item.tone}`}>
              {item.value}
            </p>
            <p className="mt-0.5 text-[10px] text-[#57534E]">{item.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {[
          { label: 'Solved', value: sqlSolved },
          { label: 'Submissions', value: sqlSubmissions },
          { label: 'Accuracy', value: formatScorePercent(sqlAccuracy) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#E6E0D6] bg-white p-2.5 text-center">
            <p className="font-mono text-base font-bold tabular-nums text-[#18181B]">
              {item.value}
            </p>
            <p className="mt-0.5 text-[10px] text-[#57534E]">{item.label}</p>
          </div>
        ))}
      </div>

      {sqlSubmissions === 0 ? (
        <p className="mt-4 border-t border-[#E6E0D6] pt-3 text-xs text-[#57534E]">
          No SQL submissions yet. Live sandbox execution is currently disabled; browse DBMS SQL challenges to prepare.
        </p>
      ) : (
        <p className="mt-4 border-t border-[#E6E0D6] pt-3 text-xs text-[#57534E]">
          View per-challenge SQL submission history inside each challenge workspace.
        </p>
      )}
    </section>
  );
}
