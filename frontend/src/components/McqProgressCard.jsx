import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ListChecks, Loader2 } from 'lucide-react';
import { fetchMcqAttemptHistory } from '../services/learningService';
import { formatScorePercent } from '../utils/learningUtils';

/**
 * Displays real Coding vs. MCQ XP separation, MCQ accuracy/counts, and recent MCQ attempts.
 * Never fabricates statistics or mixes MCQ XP into coding XP.
 */
export default function McqProgressCard({ stats }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchMcqAttemptHistory()
      .then((list) => {
        if (!active) return;
        setHistory(Array.isArray(list) ? list.slice(0, 5) : []);
      })
      .catch(() => {
        if (active) setHistory([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const codingXp = typeof stats?.codingXp === 'number' ? stats.codingXp : 0;
  const mcqXp = typeof stats?.mcqXp === 'number' ? stats.mcqXp : 0;
  const mcqAttempted = typeof stats?.mcqAttemptedCount === 'number' ? stats.mcqAttemptedCount : 0;
  const mcqSolved = typeof stats?.mcqSolvedCount === 'number' ? stats.mcqSolvedCount : 0;
  const mcqAccuracy = typeof stats?.mcqAccuracyPercent === 'number' ? stats.mcqAccuracyPercent : 0;
  const quizAttempts = typeof stats?.mcqQuizAttemptCount === 'number' ? stats.mcqQuizAttemptCount : 0;

  return (
    <section className="rounded-2xl border border-[#E6E0D6] bg-white p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
          <h3 className="font-display text-base font-bold text-[#18181B]">
            MCQ & XP Breakdown
          </h3>
        </div>
        <Link
          to="/practice/mcq"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#D95D24] hover:underline"
        >
          <span>Practise MCQs</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {[
          { label: 'Coding XP', value: `${codingXp} XP` },
          { label: 'MCQ XP', value: `${mcqXp} XP` },
          { label: 'MCQs Solved', value: mcqSolved },
          { label: 'MCQs Attempted', value: mcqAttempted },
          { label: 'MCQ Accuracy', value: formatScorePercent(mcqAccuracy) },
          { label: 'Quiz Attempts', value: quizAttempts },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#E6E0D6] bg-[#FAF7F2] p-3">
            <p className="font-mono text-base font-bold tabular-nums text-[#18181B]">
              {item.value}
            </p>
            <p className="mt-0.5 text-[11px] text-[#57534E]">{item.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 border-t border-[#E6E0D6] pt-4">
        <p className="mb-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
          Recent MCQ Activity
        </p>
        {loading ? (
          <div className="flex items-center gap-2 py-3 text-xs text-[#57534E]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D95D24]" aria-hidden="true" />
            <span>Loading recent attempts...</span>
          </div>
        ) : history.length === 0 ? (
          <p className="py-2 text-xs text-[#57534E]">
            No MCQ attempts recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E6E0D6]">
            {history.map((item) => (
              <div key={item.attemptId} className="flex items-center justify-between gap-2 py-2 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#18181B]">
                    {item.subjectName}
                    {item.topicName ? ` · ${item.topicName}` : ''}
                  </p>
                  <p className="font-mono text-[10px] text-[#57534E]">
                    {item.correctCount}/{item.totalQuestions} ({formatScorePercent(item.scorePercent)})
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] font-semibold text-[#D95D24]">
                  {item.xpAwarded > 0 ? `+${item.xpAwarded} XP` : '0 XP'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
