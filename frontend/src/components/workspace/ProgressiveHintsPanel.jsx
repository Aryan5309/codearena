import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Lock,
  Sparkles,
} from 'lucide-react';
import { fetchProblemHints, revealProblemHint } from '../../services/hintService';

const HINT_TYPE_META = {
  CONCEPTUAL: { label: 'Conceptual Hint', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  APPROACH: { label: 'Approach Hint', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  IMPLEMENTATION: {
    label: 'Implementation Hint',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
  },
};

const TIER_PERCENTS = [100, 90, 75, 50];

function computeTierXp(originalXp, hintsUsed) {
  const base = Math.max(0, Number(originalXp) || 0);
  const clamped = Math.min(3, Math.max(0, Number(hintsUsed) || 0));
  return Math.floor((base * TIER_PERCENTS[clamped]) / 100);
}

export default function ProgressiveHintsPanel({
  problemSlug,
  originalXp = 0,
  totalHintsCount = 0,
  isAuthenticated = false,
  refreshToken = 0,
}) {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [revealingOrder, setRevealingOrder] = useState(null);
  const [error, setError] = useState('');

  const loadHints = useCallback(
    async (signal) => {
      if (!problemSlug || !isAuthenticated || totalHintsCount <= 0) {
        setStatus(null);
        setError('');
        return;
      }
      setLoading(true);
      setError('');
      try {
        const data = await fetchProblemHints(problemSlug, { signal });
        if (!signal?.aborted) {
          setStatus(data);
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        if (!signal?.aborted) {
          setError(err.message || 'Unable to load hints.');
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [problemSlug, isAuthenticated, totalHintsCount],
  );

  useEffect(() => {
    if (!problemSlug || !isAuthenticated || totalHintsCount <= 0) {
      return undefined;
    }
    const controller = new AbortController();
    fetchProblemHints(problemSlug, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setStatus(data);
          setError('');
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        if (!controller.signal.aborted) {
          setError(err.message || 'Unable to load hints.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [problemSlug, isAuthenticated, totalHintsCount, refreshToken]);

  const handleReveal = async (hintOrder) => {
    if (!problemSlug || revealingOrder != null) return;
    setRevealingOrder(hintOrder);
    setError('');
    try {
      const updated = await revealProblemHint(problemSlug, hintOrder);
      setStatus(updated);
    } catch (err) {
      setError(err.message || `Could not reveal Hint ${hintOrder}.`);
      // Resync state in case another tab already unlocked this hint
      void loadHints();
    } finally {
      setRevealingOrder(null);
    }
  };

  if (!totalHintsCount || totalHintsCount <= 0) {
    return null;
  }

  const revealedCount = status?.revealedCount ?? 0;
  const totalHints = status?.totalHints ?? totalHintsCount;
  const baseXp = status?.originalXp ?? originalXp;
  const alreadySolved = Boolean(status?.alreadySolved);
  const currentPercent = status?.currentPercent ?? TIER_PERCENTS[Math.min(3, revealedCount)];
  const currentPotentialXp = status?.currentPotentialXp ?? computeTierXp(baseXp, revealedCount);

  return (
    <section
      aria-labelledby="progressive-hints-heading"
      data-testid="progressive-hints-panel"
      className="space-y-3 rounded-xl border border-[#E6E0D6] bg-[#FDFBF7] p-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#FFF4EE] text-[#D95D24]">
            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h2
            id="progressive-hints-heading"
            className="text-[13.5px] font-semibold text-[#18181B]"
          >
            Need a Hint?
          </h2>
        </div>

        {isAuthenticated && (
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
            <span
              className="rounded-full border border-[#E6E0D6] bg-white px-2 py-0.5 font-medium text-[#44403C]"
              data-testid="hints-used-counter"
            >
              {revealedCount} / {totalHints} hints used
            </span>
            {alreadySolved ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>
                  Solved ({status?.solvedXpAwarded != null ? `${status.solvedXpAwarded} XP kept` : 'XP preserved'})
                </span>
              </span>
            ) : (
              <span
                className="rounded-full border border-[#F5D5C4] bg-[#FFF4EE] px-2 py-0.5 font-semibold text-[#B94A17]"
                data-testid="hints-potential-xp"
              >
                {currentPotentialXp} / {baseXp} XP ({currentPercent}%)
              </span>
            )}
          </div>
        )}
      </div>

      {/* Reward tier summary */}
      <p className="text-[12px] leading-relaxed text-[#57534E]">
        {alreadySolved
          ? 'You have already earned your first-solve reward for this problem. Opening remaining hints will never deduct XP.'
          : 'Hints unlock one at a time and do not cost XP to view. They only scale your first accepted solve reward: 0 hints → 100%, 1 → 90%, 2 → 75%, 3 → 50%.'}
      </p>

      {/* Guest view: no hint text exposed, clear CTA */}
      {!isAuthenticated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-[#D6CFC2] bg-white px-3.5 py-3">
          <div className="flex items-center gap-2 text-xs text-[#44403C]">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#78716C]" aria-hidden="true" />
            <span>
              {totalHintsCount} progressive hints available (0 hints = {baseXp} XP · 1 = {computeTierXp(baseXp, 1)} · 2 = {computeTierXp(baseXp, 2)} · 3 = {computeTierXp(baseXp, 3)} XP).
            </span>
          </div>
          <Link
            to="/auth"
            state={{ from: `${location.pathname}${location.search}${location.hash}` }}
            className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md bg-[#D95D24] px-3 text-xs font-medium text-white transition-colors hover:bg-[#C2410C]"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Sign in to unlock</span>
          </Link>
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Authenticated progressive hints list */}
      {isAuthenticated && loading && !status && (
        <div className="flex items-center gap-2 py-2 text-xs text-[#78716C]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Loading your hints…</span>
        </div>
      )}

      {isAuthenticated && status && Array.isArray(status.hints) && (
        <div className="space-y-2.5" aria-live="polite">
          {status.hints.map((hint) => {
            const typeMeta = HINT_TYPE_META[hint.hintType] || HINT_TYPE_META.CONCEPTUAL;
            const isRevealing = revealingOrder === hint.hintOrder;
            const tierPercent = TIER_PERCENTS[Math.min(3, hint.hintOrder)];

            if (hint.unlocked) {
              return (
                <motion.div
                  key={hint.hintOrder}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                  data-testid={`hint-card-${hint.hintOrder}`}
                  className="space-y-1.5 rounded-lg border border-[#E6E0D6] bg-white p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#18181B]">
                        Hint {hint.hintOrder}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeMeta.badgeClass}`}
                      >
                        {typeMeta.label}
                      </span>
                    </div>
                    {hint.title && (
                      <span className="text-[11px] font-medium text-[#57534E]">{hint.title}</span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#27272A]">
                    {hint.content}
                  </p>
                </motion.div>
              );
            }

            if (hint.canUnlock) {
              return (
                <div
                  key={hint.hintOrder}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F5D5C4] bg-white px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#44403C]">
                    <span className="font-semibold text-[#18181B]">Hint {hint.hintOrder}</span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${typeMeta.badgeClass}`}
                    >
                      {typeMeta.label}
                    </span>
                    {!alreadySolved && (
                      <span className="font-mono text-[11px] tabular-nums text-[#78716C]">
                        First solve becomes {hint.xpIfUnlocked} XP ({tierPercent}%)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isRevealing || revealingOrder != null}
                    onClick={() => handleReveal(hint.hintOrder)}
                    data-testid={`reveal-hint-${hint.hintOrder}`}
                    className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md bg-[#18181B] px-3 text-xs font-medium text-white transition-colors hover:bg-[#D95D24] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isRevealing ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Lightbulb className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{isRevealing ? 'Revealing…' : `Reveal Hint ${hint.hintOrder}`}</span>
                  </button>
                </div>
              );
            }

            return (
              <div
                key={hint.hintOrder}
                data-testid={`hint-locked-${hint.hintOrder}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[#E6E0D6] bg-[#FAF7F2]/60 px-3 py-2 text-xs text-[#78716C]"
              >
                <div className="flex items-center gap-2">
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    Hint {hint.hintOrder} — {typeMeta.label}
                  </span>
                </div>
                <span className="text-[11px]">Unlock Hint {hint.hintOrder - 1} first</span>
              </div>
            );
          })}
        </div>
      )}

      <AnimatePresence initial={false} />
    </section>
  );
}
