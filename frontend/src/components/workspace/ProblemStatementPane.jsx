import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { extractSampleCases, parseConstraintsList } from '../../utils/workspaceUtils';

export default function ProblemStatementPane({ problem }) {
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
          <span className="rounded border border-[#F3D8C8] bg-[#FDF1EA] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#C2410C]">
            {problem.difficulty} · {problem.xpReward} XP
          </span>
          <span className="font-mono text-[11px] text-[#57534E]">
            {problem.subjectName} · /{problem.slug}
          </span>
        </div>

        <h1 className="mt-3 text-xl font-bold tracking-tight text-[#18181B] sm:text-2xl">
          {problem.title}
        </h1>
      </div>

      {/* Problem Statement */}
      <section aria-labelledby="desc-heading" className="space-y-2">
        <h2 id="desc-heading" className="text-sm font-semibold text-[#18181B]">
          Problem Statement
        </h2>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#3F3F46]">
          {problem.statement}
        </p>
      </section>

      {/* Constraints */}
      {constraints.length > 0 && (
        <section aria-labelledby="constraints-heading" className="space-y-2">
          <h2 id="constraints-heading" className="text-sm font-semibold text-[#18181B]">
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {problem.inputFormat && (
            <section className="rounded-md border border-[#E6E0D6] bg-[#FDFBF7] p-3.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                Input Format
              </h2>
              <pre className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#18181B]">
                {problem.inputFormat}
              </pre>
            </section>
          )}

          {problem.outputFormat && (
            <section className="rounded-md border border-[#E6E0D6] bg-[#FDFBF7] p-3.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                Output Format
              </h2>
              <pre className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#18181B]">
                {problem.outputFormat}
              </pre>
            </section>
          )}
        </div>
      )}

      {/* Sample Test Cases */}
      {sampleCases.length > 0 && (
        <section aria-labelledby="samples-heading" className="space-y-3">
          <h2 id="samples-heading" className="text-sm font-semibold text-[#18181B]">
            Sample Input / Output
          </h2>

          <div className="space-y-3">
            {sampleCases.map((sample) => {
              const isCopied = copiedId === sample.id;
              return (
                <div
                  key={sample.id}
                  className="rounded-md border border-[#E6E0D6] bg-[#FDFBF7] p-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#18181B]">
                      {sample.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(sample.id, sample.inputData)}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-[#E6E0D6] bg-white px-2.5 py-1 text-[11px] font-medium text-[#18181B] transition-colors hover:border-[#D95D24] hover:text-[#D95D24]"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3 w-3 text-[#047857]" aria-hidden="true" />
                          <span className="text-[#047857]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy Input</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                        Input
                      </p>
                      <pre className="mt-1 overflow-x-auto rounded border border-[#E6E0D6] bg-white p-2.5 font-mono text-xs text-[#18181B]">
                        {sample.inputData}
                      </pre>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                        Expected Output
                      </p>
                      <pre className="mt-1 overflow-x-auto rounded border border-[#E6E0D6] bg-white p-2.5 font-mono text-xs text-[#18181B]">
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
    </div>
  );
}
