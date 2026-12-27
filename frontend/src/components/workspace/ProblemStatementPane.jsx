import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Copy } from 'lucide-react';
import { extractSampleCases, parseConstraintsList } from '../../utils/workspaceUtils';

function getDifficultyBadgeClass(difficulty) {
  switch (difficulty) {
    case 'EASY':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'MEDIUM':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'HARD':
      return 'border-rose-200 bg-rose-50 text-rose-800';
    default:
      return 'border-[#E6E0D6] bg-[#FAF7F2] text-[#18181B]';
  }
}

function formatDifficultyLabel(difficulty) {
  if (!difficulty) return 'Practice';
  return difficulty.charAt(0) + difficulty.slice(1).toLowerCase();
}

export default function ProblemStatementPane({ problem }) {
  const shouldReduceMotion = useReducedMotion();
  const [copiedId, setCopiedId] = useState(null);

  const constraints = parseConstraintsList(problem?.constraints);
  const sampleCases = extractSampleCases(problem);

  const handleCopy = async (caseId, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(caseId);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === caseId ? null : prev));
      }, 1600);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${getDifficultyBadgeClass(problem.difficulty)}`}
          >
            {formatDifficultyLabel(problem.difficulty)} • {problem.xpReward} XP
          </span>
          <span className="font-mono text-[11px] text-[#57534E]">
            {problem.subjectName}
          </span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-bold leading-tight tracking-[-0.03em] text-[#18181B] sm:text-[26px]">
          {problem.title}
        </h1>
      </div>

      {/* Practical HTML/CSS Challenge Banner (never falsely executed as stdin/stdout) */}
      {(problem.subjectSlug === 'html' || problem.subjectSlug === 'css'
        || String(problem.statement || '').includes('Practical Frontend Challenge')) && (
        <div
          role="note"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
        >
          <span className="font-semibold">Practical Frontend Challenge:</span> This HTML/CSS exercise uses the acceptance checklist below rather than the stdin/stdout code judge.
        </div>
      )}

      {/* Problem Statement */}
      <section aria-labelledby="desc-heading" className="space-y-2">
        <h2 id="desc-heading" className="eyebrow-label text-[#57534E]">
          Problem Statement
        </h2>
        <p className="max-w-prose whitespace-pre-wrap font-sans text-[15px] leading-[1.7] text-[#27272A]">
          {problem.statement}
        </p>
      </section>

      {/* Constraints */}
      {constraints.length > 0 && (
        <section aria-labelledby="constraints-heading" className="space-y-2">
          <h2
            id="constraints-heading"
            className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#57534E]"
          >
            Constraints
          </h2>
          <ul className="space-y-1.5 border-l-2 border-[#E6E0D6] pl-3.5 font-mono text-xs text-[#57534E]">
            {constraints.map((rule, idx) => (
              <li key={`${idx}-${rule}`}>{rule}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Input & Output Format */}
      {(problem.inputFormat || problem.outputFormat) && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {problem.inputFormat && (
            <section className="rounded-xl border border-[#E6E0D6] bg-[#FDFBF7] p-3.5">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                Input Format
              </h2>
              <pre className="mt-2 whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-[#18181B]">
                {problem.inputFormat}
              </pre>
            </section>
          )}

          {problem.outputFormat && (
            <section className="rounded-xl border border-[#E6E0D6] bg-[#FDFBF7] p-3.5">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                Output Format
              </h2>
              <pre className="mt-2 whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-[#18181B]">
                {problem.outputFormat}
              </pre>
            </section>
          )}
        </div>
      )}

      {/* Sample Test Cases */}
      {sampleCases.length > 0 && (
        <section aria-labelledby="samples-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="samples-heading"
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#57534E]"
            >
              Sample Test Cases
            </h2>
            <span className="font-mono text-[11px] text-[#57534E]">
              Sample Input / Output
            </span>
          </div>

          <div className="space-y-3">
            {sampleCases.map((sample) => {
              const isCopied = copiedId === sample.id;
              return (
                <div
                  key={sample.id}
                  className="rounded-xl border border-[#E6E0D6] bg-[#FDFBF7] p-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#18181B]">
                      {sample.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(sample.id, sample.inputData)}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white px-2.5 py-1 text-[11px] font-medium text-[#18181B] transition-colors duration-200 hover:border-[#D95D24] hover:text-[#D95D24]"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {isCopied ? (
                          <motion.span
                            key="copied"
                            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.9 }}
                            transition={{ duration: 0.15 }}
                            className="inline-flex items-center gap-1.5 text-[#047857]"
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            <span>Copied</span>
                          </motion.span>
                        ) : (
                          <motion.span
                            key="copy"
                            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.9 }}
                            transition={{ duration: 0.15 }}
                            className="inline-flex items-center gap-1.5"
                          >
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Copy</span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#57534E]">
                        Input
                      </p>
                      <pre className="mt-1 overflow-x-auto rounded-lg border border-[#E6E0D6] bg-white p-2.5 font-mono text-[13px] text-[#18181B]">
                        {sample.inputData}
                      </pre>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#57534E]">
                        Expected Output
                      </p>
                      <pre className="mt-1 overflow-x-auto rounded-lg border border-[#E6E0D6] bg-white p-2.5 font-mono text-[13px] text-[#18181B]">
                        {sample.expectedOutput}
                      </pre>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Optional Explanation */}
      {problem.explanation && (
        <section aria-labelledby="explanation-heading" className="space-y-2">
          <h2 id="explanation-heading" className="eyebrow-label text-[#57534E]">
            Explanation
          </h2>
          <p className="max-w-prose whitespace-pre-wrap rounded-xl border border-[#E6E0D6] bg-[#FDFBF7] p-3.5 font-sans text-[14px] leading-[1.7] text-[#44403C]">
            {problem.explanation}
          </p>
        </section>
      )}
    </div>
  );
}
