export default function LoadingLines({
  text = 'Loading',
  subtext,
  fullScreen = false,
  className = '',
}) {
  const letters = Array.from(String(text || 'Loading'));

  const loaderContent = (
    <div
      role="status"
      aria-live="polite"
      className={[
        'relative flex flex-col items-center justify-center overflow-hidden px-4 py-3 text-center',
        className,
      ].join(' ')}
    >
      {/* Vertical Scanline Sweep Stage */}
      <div className="relative flex h-24 w-full max-w-[300px] items-center justify-center overflow-hidden">
        {/* Vertical Striped Mask */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 [mask-image:repeating-linear-gradient(90deg,transparent_0,transparent_6px,black_7px,black_8px)]"
        >
          {/* Editorial Warm Spotlight Sweeping Behind Scanlines */}
          <div className="animate-scanline-sweep animate-scanline-opacity absolute inset-0 [mask-image:radial-gradient(circle_at_50%_50%,black_10%,transparent_65%)]">
            <div
              className="h-full w-full"
              style={{
                backgroundImage: [
                  'radial-gradient(circle at 28% 48%, rgba(217, 93, 36, 0.72), transparent 52%)',
                  'radial-gradient(circle at 52% 45%, rgba(245, 158, 11, 0.58), transparent 55%)',
                  'radial-gradient(circle at 68% 54%, rgba(194, 65, 12, 0.65), transparent 50%)',
                  'radial-gradient(circle at 46% 62%, rgba(214, 199, 178, 0.55), transparent 60%)',
                ].join(', '),
              }}
            />
          </div>
        </div>

        {/* Sequential Wave Letters */}
        <div
          aria-hidden="true"
          className="relative z-10 flex items-center justify-center font-display text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl"
        >
          {letters.map((char, idx) => (
            <span
              key={`${idx}-${char}`}
              className="animate-letter-wave inline-block will-change-transform"
              style={{ animationDelay: `${0.1 + idx * 0.09}s` }}
            >
              {char === ' ' ? '\u00A0' : char}
            </span>
          ))}
        </div>
      </div>

      <span className="sr-only">{text}</span>

      {subtext && (
        <p className="mt-1 font-mono text-xs tracking-wide text-[#57534E]">
          {subtext}
        </p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-[55vh] w-full items-center justify-center bg-[#FAF7F2] px-4">
        {loaderContent}
      </div>
    );
  }

  return loaderContent;
}
