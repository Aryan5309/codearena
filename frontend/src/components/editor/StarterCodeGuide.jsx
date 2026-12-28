import { useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { getProblemTypeLabel } from '../../utils/editorConfig';

const SOURCE_LABELS = {
  problem: 'Problem-specific starter',
  problem_type: 'Type-specific template',
  subject: 'Subject template',
  fallback: 'Standard template',
};

/**
 * Collapsible, language- and problem-specific explanation panel teaching beginners
 * why the starter code is structured the way it is and where to write their solution.
 */
export default function StarterCodeGuide({ config, subjectSlug, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);

  if (!config) return null;
  const lines = Array.isArray(config.starterExplanation) ? config.starterExplanation : [];
  if (lines.length === 0 && !config.entryPoint && !config.requiredClass) {
    return null;
  }

  return (
    <div className="shrink-0 border-b border-[#E6E0D6] bg-[#FAF7F2]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-[#F3EFE8] sm:px-4"
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <Info className="h-3.5 w-3.5 shrink-0 text-[#D95D24]" aria-hidden="true" />
          <span className="font-semibold text-[#18181B]">Understand the starter code</span>
          <span className="hidden rounded border border-[#E6E0D6] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#57534E] sm:inline-flex">
            {SOURCE_LABELS[config.templateSource] || 'Template'}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#57534E] transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="space-y-2 border-t border-[#E6E0D6] bg-white px-3 py-3 text-xs text-[#44403C] sm:px-4">
          <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
            <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2 py-0.5 text-[#18181B]">
              Type: {getProblemTypeLabel(config.problemType, subjectSlug)}
            </span>
            {config.fileName && (
              <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2 py-0.5 text-[#18181B]">
                File: {config.fileName}
              </span>
            )}
            {config.entryPoint && (
              <span className="rounded border border-[#E6E0D6] bg-[#FAF7F2] px-2 py-0.5 text-[#18181B]">
                Entry: {config.entryPoint}
              </span>
            )}
            {config.requiredClass && (
              <span className="rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-900">
                Structure: {config.requiredClass}
              </span>
            )}
            {config.requiredMethod && (
              <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-900">
                Method: {config.requiredMethod}
              </span>
            )}
          </div>

          <ul className="list-disc space-y-1 pl-4 leading-relaxed">
            {lines.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>

          <p className="font-mono text-[10px] text-[#57534E]">
            Shortcuts: Tab to indent · Ctrl+/ toggle comment · Ctrl+S save draft locally
            {config.canRun ? ' · Ctrl+Enter run samples' : ''}
          </p>
        </div>
      )}
    </div>
  );
}
