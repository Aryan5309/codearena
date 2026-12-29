import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Award, Check, Clock, Cpu } from 'lucide-react';

const AUTO_REDIRECT_SECONDS = 6;

const CONFETTI_BURST = [
  { angle: -165, dist: 96, color: '#10B981', size: 8, round: true },
  { angle: -140, dist: 112, color: '#D95D24', size: 7, round: false },
  { angle: -118, dist: 98, color: '#F59E0B', size: 8, round: true },
  { angle: -96, dist: 118, color: '#4663D9', size: 6, round: false },
  { angle: -72, dist: 102, color: '#10B981', size: 7, round: false },
  { angle: -50, dist: 114, color: '#D95D24', size: 8, round: true },
  { angle: -24, dist: 94, color: '#F59E0B', size: 7, round: false },
  { angle: 4, dist: 104, color: '#10B981', size: 8, round: true },
  { angle: 28, dist: 92, color: '#4663D9', size: 7, round: true },
  { angle: 56, dist: 106, color: '#D95D24', size: 6, round: false },
  { angle: 82, dist: 96, color: '#F59E0B', size: 7, round: true },
  { angle: 112, dist: 102, color: '#10B981', size: 6, round: false },
  { angle: 138, dist: 98, color: '#4663D9', size: 8, round: true },
  { angle: 162, dist: 94, color: '#D95D24', size: 7, round: false },
];

const LANGUAGE_LABELS = {
  java: 'Java 21',
  c: 'C',
  cpp: 'C++',
  python: 'Python 3',
  javascript: 'JavaScript',
};

function CelebrationDialogCard({ celebration, onAcknowledge, onStay }) {
  const shouldReduceMotion = useReducedMotion();
  const [secondsLeft, setSecondsLeft] = useState(AUTO_REDIRECT_SECONDS);
  const okButtonRef = useRef(null);
  const onAckRef = useRef(onAcknowledge);
  const onStayRef = useRef(onStay);

  useEffect(() => {
    onAckRef.current = onAcknowledge;
    onStayRef.current = onStay;
  }, [onAcknowledge, onStay]);

  useEffect(() => {
    const focusTimer = window.setTimeout(() => {
      okButtonRef.current?.focus();
    }, 60);

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    const redirectTimer = window.setTimeout(() => {
      onAckRef.current?.();
    }, AUTO_REDIRECT_SECONDS * 1000);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onStayRef.current?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.clearInterval(intervalId);
      window.clearTimeout(redirectTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const xpAwarded = Number(celebration.xpAwarded || 0);
  const passedCount = celebration.passedCount ?? 0;
  const totalCount = celebration.totalCount ?? 0;
  const langLabel =
    LANGUAGE_LABELS[String(celebration.language || '').toLowerCase()] ||
    celebration.language ||
    '';

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={shouldReduceMotion ? undefined : { opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.22 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/45 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accepted-celebration-title"
      aria-describedby="accepted-celebration-desc"
      data-testid="accepted-celebration-modal"
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.86, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.94, y: 12 }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 360, damping: 28 }
        }
        className="relative w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#A7F3D0] bg-white shadow-[0_32px_80px_rgba(24,24,27,0.28)]"
      >
        {/* Top 6-second auto-return countdown progress bar */}
        <div className="h-1.5 w-full bg-[#ECFDF5]">
          <motion.div
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: AUTO_REDIRECT_SECONDS, ease: 'linear' }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full bg-gradient-to-r from-[#059669] via-[#10B981] to-[#D95D24]"
          />
        </div>

        <div className="relative px-6 pt-8 pb-6 text-center sm:px-8">
          {/* Animated Checkmark & Confetti Burst */}
          <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
            {!shouldReduceMotion &&
              CONFETTI_BURST.map((p, idx) => {
                const rad = (p.angle * Math.PI) / 180;
                const tx = Math.cos(rad) * p.dist;
                const ty = Math.sin(rad) * p.dist;
                return (
                  <motion.span
                    key={idx}
                    aria-hidden="true"
                    initial={{ opacity: 1, x: 0, y: 0, scale: 0.5, rotate: 0 }}
                    animate={{
                      opacity: [1, 1, 0],
                      x: tx,
                      y: ty,
                      scale: [0.6, 1.15, 0.7],
                      rotate: idx % 2 === 0 ? 180 : -180,
                    }}
                    transition={{
                      duration: 1.05,
                      delay: 0.08 + (idx % 4) * 0.04,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      width: p.size,
                      height: p.round ? p.size : p.size * 0.55,
                      backgroundColor: p.color,
                      borderRadius: p.round ? '9999px' : '2px',
                    }}
                    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                  />
                );
              })}

            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                initial={{ scale: 0.7, opacity: 0.65 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#10B981]"
              />
            )}

            <motion.div
              initial={shouldReduceMotion ? false : { scale: 0.4, rotate: -14 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 420, damping: 20, delay: 0.04 }
              }
              className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#10B981] to-[#047857] text-white shadow-[0_14px_32px_rgba(5,150,105,0.38)]"
            >
              <Check className="h-10 w-10 stroke-[3]" aria-hidden="true" />
            </motion.div>
          </div>

          <p className="mt-5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#047857]">
            CodeArena · Accepted
          </p>

          <h2
            id="accepted-celebration-title"
            className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#18181B] sm:text-[28px]"
          >
            Congratulations!
          </h2>

          <p
            id="accepted-celebration-desc"
            className="mt-1 text-sm font-medium text-[#57534E]"
          >
            Your code is accepted.
            {celebration.problemTitle ? (
              <>
                {' '}
                <span className="font-semibold text-[#18181B]">
                  {celebration.problemTitle}
                </span>
              </>
            ) : null}
          </p>

          {/* Verified Verdict Stats */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 text-left">
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#047857]">
                Test Cases
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#065F46]">
                {passedCount} / {totalCount} Passed
              </p>
            </div>

            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5">
              <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#B45309]">
                <Award className="h-3 w-3" aria-hidden="true" />
                <span>Reward</span>
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#92400E]">
                {xpAwarded > 0 ? `+${xpAwarded} XP Earned` : 'Already Solved'}
              </p>
              {xpAwarded > 0 && celebration.originalXp != null && celebration.hintsUsed != null && (
                <p className="mt-0.5 font-mono text-[10px] text-[#B45309]">
                  {celebration.hintsUsed === 0
                    ? `100% of ${celebration.originalXp} XP (0 hints)`
                    : `${Math.round((Number(celebration.xpMultiplier ?? 1)) * 100)}% of ${celebration.originalXp} XP (${celebration.hintsUsed} ${celebration.hintsUsed === 1 ? 'hint' : 'hints'})`}
                </p>
              )}
            </div>
          </div>

          {(celebration.executionTimeMs != null || langLabel) && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono text-[11px] font-medium tabular-nums text-[#57534E]">
              {langLabel && (
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3.5 w-3.5 text-[#78716C]" aria-hidden="true" />
                  {langLabel}
                </span>
              )}
              {celebration.executionTimeMs != null && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#78716C]" aria-hidden="true" />
                  {celebration.executionTimeMs} ms
                </span>
              )}
              {celebration.memoryUsedKb != null && (
                <span>{celebration.memoryUsedKb} KB</span>
              )}
            </div>
          )}

          {/* Primary OK button + subtle Stay option */}
          <div className="mt-6 space-y-2.5">
            <motion.button
              ref={okButtonRef}
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
              onClick={onAcknowledge}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#059669] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(5,150,105,0.28)] transition-colors hover:bg-[#047857] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:ring-offset-2"
            >
              OK
            </motion.button>

            <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-[#78716C]">
              <span className="font-mono tabular-nums">
                Returning in {secondsLeft}s…
              </span>
              <button
                type="button"
                onClick={onStay}
                className="font-medium text-[#57534E] underline underline-offset-2 transition-colors hover:text-[#18181B]"
              >
                Stay in workspace
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/**
 * Centered full-submit celebration modal shown when a student's submission is ACCEPTED.
 * Auto-dismisses and returns to the subject problem list after 6 seconds, or immediately
 * when the student clicks OK. Students can also choose "Stay in workspace".
 */
export default function AcceptedCelebrationModal({
  celebration,
  onAcknowledge,
  onStay,
}) {
  const activeKey = celebration
    ? `${celebration.submissionId ?? ''}:${celebration.problemSlug ?? ''}:${celebration.submittedAt ?? ''}`
    : '';

  return (
    <AnimatePresence>
      {celebration && (
        <CelebrationDialogCard
          key={activeKey || 'accepted-modal'}
          celebration={celebration}
          onAcknowledge={onAcknowledge}
          onStay={onStay}
        />
      )}
    </AnimatePresence>
  );
}
