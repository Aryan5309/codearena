import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BookOpen, Check, ChevronDown, Copy, ExternalLink, Tag } from 'lucide-react';
import { extractSampleCases, parseConstraintsList } from '../../utils/workspaceUtils';
import { isPracticalFrontendProblem, isSafeHttpUrl } from '../../utils/editorConfig';
import ProgressiveHintsPanel from './ProgressiveHintsPanel';

function getDifficultyBadgeClass(difficulty) {
  switch (difficulty) {
    case 'EASY':
      return 'bg-emerald-50 text-emerald-700';
    case 'MEDIUM':
      return 'bg-amber-50 text-amber-700';
    case 'HARD':
      return 'bg-rose-50 text-rose-700';
    default:
      return 'bg-[#FAF7F2] text-[#18181B]';
  }
}

function formatDifficultyLabel(difficulty) {
  if (!difficulty) return 'Practice';
  return difficulty.charAt(0) + difficulty.slice(1).toLowerCase();
}

export default function ProblemStatementPane({
  problem,
  isAuthenticated = false,
  hintsRefreshToken = 0,
}) {
  const shouldReduceMotion = useReducedMotion();
  const [copiedId, setCopiedId] = useState(null);
  const [showTopics, setShowTopics] = useState(false);
  const [showFormat, setShowFormat] = useState(false);
  const [showEditorial, setShowEditorial] = useState(false);

  const constraints = parseConstraintsList(problem?.constraints);
  const sampleCases = extractSampleCases(problem);
  const sampleExplanations = Array.isArray(problem?.sampleExplanations) ? problem.sampleExplanations : [];
  const taskSteps = Array.isArray(problem?.taskSteps) ? problem.taskSteps : [];
  const edgeCases = Array.isArray(problem?.edgeCases) ? problem.edgeCases : [];
  const learningObjectives = Array.isArray(problem?.learningObjectives) ? problem.learningObjectives : [];
  const prepCategories = (Array.isArray(problem?.prepCategories) ? problem.prepCategories : [])
    .filter((cat) => String(cat || '').toUpperCase() !== 'BEU');
  const interviewPatterns = Array.isArray(problem?.interviewPatterns) ? problem.interviewPatterns : [];
  const rawProvenance = problem.provenanceLabel || problem.sourceName || '';
  const visibleProvenance = /\b(beu|105303|sem(?:ester)?\s*\d|unit\s*\d)\b/i.test(rawProvenance)
    ? ''
    : rawProvenance;
  const isPracticalFrontend =
    isPracticalFrontendProblem(problem) ||
    String(problem.statement || '').includes('Practical Frontend Challenge');
  const visibleSampleCases = isPracticalFrontend
    ? sampleCases.filter((sample) => !/^PRACTICAL_CHECKLIST_\d+$/i.test(String(sample?.inputData || '').trim()))
    : sampleCases;
  const safeSourceUrl = isSafeHttpUrl(problem.sourceUrl) && !/beuconnect/i.test(problem.sourceUrl)
    ? problem.sourceUrl.trim()
    : null;

  const hasMetadata = Boolean(
    prepCategories.length > 0 ||
      interviewPatterns.length > 0 ||
      problem.gateTopic ||
      visibleProvenance ||
      safeSourceUrl ||
      problem.timeComplexity ||
      problem.spaceComplexity,
  );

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
    <div className="space-y-5 p-4 sm:p-5">
      {/* Title + Slim LeetCode-style Pill Row */}
      <div className="space-y-2.5">
        <h1 className="font-display text-xl font-bold leading-snug tracking-[-0.025em] text-[#18181B] sm:text-2xl">
          {problem.title}
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${getDifficultyBadgeClass(problem.difficulty)}`}
          >
            {formatDifficultyLabel(problem.difficulty)} · {problem.xpReward} XP
          </span>

          {problem.subjectName && (
            <span className="inline-flex items-center rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-xs text-[#57534E]">
              {problem.subjectName}
            </span>
          )}

          {hasMetadata && (
            <button
              type="button"
              onClick={() => setShowTopics((prev) => !prev)}
              aria-expanded={showTopics}
              className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-xs text-[#57534E] transition-colors hover:bg-[#F3EFE8] hover:text-[#18181B]"
            >
              <Tag className="h-3 w-3" aria-hidden="true" />
              <span>Topics</span>
            </button>
          )}
        </div>

        {/* Collapsible metadata details (keeps pane calm on open) */}
        {showTopics && hasMetadata && (
          <div className="space-y-2 rounded-lg bg-[#FDFBF7] px-3 py-2.5 text-xs text-[#57534E]">
            <div className="flex flex-wrap items-center gap-1.5">
              {prepCategories.map((cat) => (
                <span
                  key={cat}
                  className="rounded-full bg-[#FFF4EE] px-2 py-0.5 font-mono text-[10px] font-medium text-[#B94A17]"
                >
                  {cat}
                </span>
              ))}
              {problem.gateTopic && (
                <span className="rounded-full bg-violet-50 px-2 py-0.5 font-mono text-[10px] text-violet-900">
                  GATE: {problem.gateTopic}
                </span>
              )}
              {interviewPatterns.map((pat) => (
                <span
                  key={pat}
                  className="rounded-full border border-[#E6E0D6] bg-white px-2 py-0.5 font-mono text-[10px]"
                >
                  {pat}
                </span>
              ))}
            </div>

            {(problem.timeComplexity || problem.spaceComplexity) && (
              <div className="flex flex-wrap gap-3 font-mono text-[11px] text-[#44403C]">
                {problem.timeComplexity && <span>Time: {problem.timeComplexity}</span>}
                {problem.spaceComplexity && <span>Space: {problem.spaceComplexity}</span>}
              </div>
            )}

            {(visibleProvenance || safeSourceUrl) && (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {visibleProvenance && <span>{visibleProvenance}</span>}
                {safeSourceUrl && (
                  <a
                    href={safeSourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 font-medium text-[#D95D24] hover:underline"
                  >
                    <span>Source</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Practical HTML/CSS Challenge Banner */}
      {isPracticalFrontend && (
        <div
          role="note"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
        >
          <span className="font-semibold">Practical Frontend Challenge:</span> This HTML/CSS exercise uses the live preview and acceptance checklist rather than the stdin/stdout code judge.
        </div>
      )}

      {/* Problem Statement */}
      <section aria-label="Problem description">
        <p className="max-w-prose whitespace-pre-wrap font-sans text-[14.5px] leading-[1.7] text-[#27272A]">
          {problem.statement}
        </p>
      </section>

      {/* What You Need to Do */}
      {taskSteps.length > 0 && (
        <section aria-labelledby="task-steps-heading" className="space-y-2 rounded-lg bg-[#FDFBF7] px-3.5 py-3">
          <h2 id="task-steps-heading" className="text-[13px] font-semibold text-[#18181B]">
            What You Need to Do
          </h2>
          <ol className="list-decimal space-y-1 pl-5 text-[13.5px] leading-relaxed text-[#3F3F46]">
            {taskSteps.map((step, idx) => (
              <li key={`${idx}-${step.slice(0, 24)}`}>{step}</li>
            ))}
          </ol>
        </section>
      )}

      {/* Clean LeetCode-style Examples */}
      {visibleSampleCases.length > 0 && (
        <section aria-label="Sample examples" className="space-y-4">
          {visibleSampleCases.map((sample, idx) => {
            const isCopied = copiedId === sample.id;
            const sampleNote =
              sampleExplanations[sample.orderIndex - 1] ?? sampleExplanations[idx] ?? null;
            return (
              <div key={sample.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13.5px] font-semibold text-[#18181B]">
                    Example {idx + 1}:
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy(sample.id, sample.inputData)}
                    aria-label={`Copy input for example ${idx + 1}`}
                    className="inline-flex min-h-[26px] items-center gap-1 rounded px-1.5 text-[11px] text-[#78716C] transition-colors hover:bg-[#FAF7F2] hover:text-[#18181B]"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {isCopied ? (
                        <motion.span
                          key="copied"
                          initial={shouldReduceMotion ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                          transition={{ duration: 0.12 }}
                          className="inline-flex items-center gap-1 text-emerald-700"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Copied</span>
                        </motion.span>
                      ) : (
                        <motion.span
                          key="copy"
                          initial={shouldReduceMotion ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                          transition={{ duration: 0.12 }}
                          className="inline-flex items-center gap-1"
                        >
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy</span>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </button>
                </div>

                <div className="space-y-1 border-l-2 border-[#E6E0D6] pl-3.5 font-mono text-[13px] leading-relaxed text-[#27272A]">
                  <p className="whitespace-pre-wrap break-words">
                    <span className="font-sans font-semibold text-[#18181B]">Input:</span>{' '}
                    {sample.inputData}
                  </p>
                  <p className="whitespace-pre-wrap break-words">
                    <span className="font-sans font-semibold text-[#18181B]">Output:</span>{' '}
                    {sample.expectedOutput}
                  </p>
                  {sampleNote && (
                    <p className="font-sans text-[13px] leading-relaxed text-[#57534E]">
                      <span className="font-semibold text-[#18181B]">Explanation:</span>{' '}
                      {sampleNote}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Constraints */}
      {constraints.length > 0 && (
        <section aria-labelledby="constraints-heading" className="space-y-2">
          <h2 id="constraints-heading" className="text-[13.5px] font-semibold text-[#18181B]">
            Constraints:
          </h2>
          <ul className="list-disc space-y-1 pl-5 font-mono text-[12.5px] text-[#44403C]">
            {constraints.map((rule, idx) => (
              <li key={`${idx}-${rule}`}>{rule}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Important Edge Cases */}
      {edgeCases.length > 0 && (
        <section aria-labelledby="edge-cases-heading" className="space-y-1.5">
          <h2 id="edge-cases-heading" className="text-[13px] font-semibold text-[#18181B]">
            Important Edge Cases
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[#57534E]">
            {edgeCases.map((item, idx) => (
              <li key={`${idx}-${item.slice(0, 24)}`}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Learning Objectives */}
      {learningObjectives.length > 0 && (
        <section aria-labelledby="learning-objectives-heading" className="space-y-1.5">
          <h2 id="learning-objectives-heading" className="text-[13px] font-semibold text-[#18181B]">
            Learning Objectives
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[#57534E]">
            {learningObjectives.map((obj, idx) => (
              <li key={`${idx}-${obj.slice(0, 24)}`}>{obj}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Progressive Hints */}
      <ProgressiveHintsPanel
        problemSlug={problem?.slug}
        originalXp={problem?.xpReward ?? 0}
        totalHintsCount={problem?.totalHintsCount ?? 0}
        isAuthenticated={isAuthenticated}
        refreshToken={hintsRefreshToken}
      />

      {/* Collapsible Input & Output Format (reduces clutter by default) */}
      {(problem.inputFormat || problem.outputFormat) && (
        <section className="border-t border-[#E6E0D6] pt-3">
          <button
            type="button"
            aria-expanded={showFormat}
            onClick={() => setShowFormat((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 py-1 text-left text-xs font-medium text-[#57534E] transition-colors hover:text-[#18181B]"
          >
            <span>Input &amp; Output Format</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showFormat ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {showFormat && (
            <div className="mt-2 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              {problem.inputFormat && (
                <div className="rounded-lg bg-[#FAF7F2] p-3">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
                    Input Format
                  </p>
                  <pre className="mt-1 whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-[#18181B]">
                    {problem.inputFormat}
                  </pre>
                </div>
              )}
              {problem.outputFormat && (
                <div className="rounded-lg bg-[#FAF7F2] p-3">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
                    Output Format
                  </p>
                  <pre className="mt-1 whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-[#18181B]">
                    {problem.outputFormat}
                  </pre>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Collapsible Approach & Editorial */}
      {(problem.approachSummary || problem.explanation) && (
        <section aria-labelledby="explanation-heading" className="border-t border-[#E6E0D6] pt-3">
          <button
            type="button"
            id="explanation-heading"
            aria-expanded={showEditorial}
            onClick={() => setShowEditorial((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 py-1 text-left text-xs font-medium text-[#57534E] transition-colors hover:text-[#18181B]"
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-[#D95D24]" aria-hidden="true" />
              <span>{showEditorial ? 'Hide Approach & Editorial' : 'Approach & Editorial'}</span>
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showEditorial ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {showEditorial && (
            <div className="mt-2 space-y-3 rounded-lg bg-[#FDFBF7] p-3 text-[13.5px] leading-[1.65] text-[#44403C]">
              {problem.approachSummary && (
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
                    Expected Approach
                  </p>
                  <p className="mt-1 max-w-prose whitespace-pre-wrap">{problem.approachSummary}</p>
                </div>
              )}
              {problem.explanation && (
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
                    Editorial Explanation
                  </p>
                  <p className="mt-1 max-w-prose whitespace-pre-wrap">{problem.explanation}</p>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
