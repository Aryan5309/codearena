import { useEffect, useState } from 'react';
import { BookOpen, Code2, FileCode2, Play, Send, X } from 'lucide-react';

function buildSteps({ mode = 'coding', runSupported = false, submitSupported = false }) {
  if (mode === 'practical') {
    return [
      {
        title: '1. Read the problem statement',
        icon: BookOpen,
        body: 'Review what layout, semantic tags, accessibility rules, or visual styles the exercise asks you to build.',
      },
      {
        title: '2. Inspect the starter code',
        icon: FileCode2,
        body: 'Open "Understand the starter code" to see the file name and structure provided for this HTML or CSS exercise.',
      },
      {
        title: '3. Edit your markup or styles',
        icon: Code2,
        body: 'Write your HTML or CSS in the editor. Drafts save locally in your browser (Ctrl+S saves anytime) without losing edits when you switch tabs.',
      },
      {
        title: '4. Preview safely in the sandbox',
        icon: Play,
        body: 'Use the Live Preview tab to inspect your work inside a locked sandboxed iframe with scripts disabled for safety.',
      },
      {
        title: '5. Self-review with the checklist',
        icon: Send,
        body: 'HTML and CSS exercises are NOT graded by the stdin/stdout code judge. Tick off each checklist requirement as you verify your design.',
      },
    ];
  }

  if (mode === 'sql') {
    return [
      {
        title: '1. Read the SQL challenge',
        icon: BookOpen,
        body: 'Check the exact columns, filters, and ordering rules required in the Description pane.',
      },
      {
        title: '2. Inspect the starter query & tables',
        icon: FileCode2,
        body: 'Open the Tables tab for schema columns, primary/foreign keys, sample rows, and expected sample output.',
      },
      {
        title: '3. Write your MySQL 8.0 query',
        icon: Code2,
        body: 'Use the SQL editor to compose your query. Drafts save locally per challenge (Ctrl+S saves anytime).',
      },
      {
        title: '4. Run against sample tables',
        icon: Play,
        body: runSupported
          ? 'Run executes your query against the isolated SQL sandbox to compare with visible sample tables.'
          : 'Live SQL execution is currently disabled in this environment. You can still write and save your SQL drafts safely.',
      },
      {
        title: '5. Submit for full evaluation',
        icon: Send,
        body: submitSupported
          ? 'Submit checks your query against hidden test cases inside the remote SQL sandbox.'
          : 'Graded SQL submission will activate once the isolated remote SQL sandbox is enabled.',
      },
    ];
  }

  return [
    {
      title: '1. Problem statement',
      icon: BookOpen,
      body: 'Start by reading the description, constraints, Input Format, Output Format, and Sample Test Cases carefully.',
    },
    {
      title: '2. Starter code',
      icon: FileCode2,
      body: 'This is the starting file and entry point provided for your problem and language. Expand "Understand the starter code" to learn what each part does.',
    },
    {
      title: '3. Code editor',
      icon: Code2,
      body: 'Write your solution in the marked TODO section. Drafts save locally per problem and language (Ctrl+S saves; Ctrl+/ toggles comments; Tab indents).',
    },
    {
      title: '4. Run',
      icon: Play,
      body: runSupported
        ? 'Run tests your code against the visible sample test cases only and shows actual vs expected output.'
        : 'Live code execution is currently turned off in this environment, so Run is disabled. No fake results are ever shown.',
    },
    {
      title: '5. Submit',
      icon: Send,
      body: submitSupported
        ? 'Submit sends your solution for full grading including hidden test cases and awards XP once accepted.'
        : 'Full graded submission is currently turned off until an isolated remote code runner is enabled.',
    },
  ];
}

/**
 * Dismissible 5-step first-time beginner walkthrough.
 * Persists dismissal via localStorage; reopened anytime from the toolbar Help button.
 */
export default function EditorWalkthrough({
  isOpen,
  mode = 'coding',
  runSupported = false,
  submitSupported = false,
  onClose,
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const steps = buildSteps({ mode, runSupported, submitSupported });
  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const step = steps[safeIndex];

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !step) return null;
  const Icon = step.icon;
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === steps.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkthrough-step-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/45 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E6E0D6] bg-white p-5 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D95D24]/25 bg-[#FFF4EE] text-[#D95D24]">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
                Quick Guide · Step {safeIndex + 1} of {steps.length}
              </p>
              <h2
                id="walkthrough-step-title"
                className="font-display text-base font-bold text-[#18181B]"
              >
                {step.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close walkthrough"
            className="rounded-lg p-1.5 text-[#57534E] transition-colors hover:bg-[#FAF7F2] hover:text-[#18181B]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#44403C]">{step.body}</p>

        {/* Step dots */}
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {steps.map((s, idx) => (
            <span
              key={s.title}
              className={`h-1.5 rounded-full transition-all ${
                idx === safeIndex ? 'w-6 bg-[#D95D24]' : 'w-1.5 bg-[#E6E0D6]'
              }`}
            />
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#E6E0D6] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:text-[#18181B]"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="min-h-[36px] rounded-lg border border-[#E6E0D6] bg-white px-3 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#FAF7F2] disabled:opacity-40"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  setStepIndex(0);
                  onClose?.();
                } else {
                  setStepIndex((i) => Math.min(steps.length - 1, i + 1));
                }
              }}
              className="min-h-[36px] rounded-lg bg-[#D95D24] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C]"
            >
              {isLast ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
