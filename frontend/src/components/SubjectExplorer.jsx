import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Layers } from 'lucide-react';
import { DEMO_SUBJECTS, SUBJECT_CATEGORIES } from '../data/demoSubjects';
import SubjectIllustration from './SubjectIllustration';

const SubjectStage3D = lazy(() => import('./SubjectStage3D'));

function checkWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

function SubjectDossier({ subject, variant = 'desktop', enable3D = false, reducedMotion = false }) {
  const svgPreview = (
    <div className="flex h-44 w-full items-center justify-center border border-[#D9D5CB] bg-[#F2EFE7]">
      <div className="scale-150">
        <SubjectIllustration
          subjectId={subject.id}
          primary={subject.primaryTone}
          secondary={subject.secondaryTone}
        />
      </div>
    </div>
  );

  return (
    <div className={variant === 'mobile' ? 'border-t border-[#D9D5CB] bg-white p-4' : ''}>
      <div className="flex items-center justify-between border-b border-[#D9D5CB] pb-3.5">
        <div className="flex items-center gap-2.5">
          <span
            className="h-2 w-2"
            style={{ backgroundColor: subject.primaryTone }}
            aria-hidden="true"
          />
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#20283D]">
            {subject.index} / {subject.shortCode}
          </span>
        </div>
        <code className="border border-[#D9D5CB] bg-[#F2EFE7] px-2.5 py-0.5 font-mono text-xs text-[#4059C7]">
          {subject.motif}
        </code>
      </div>

      {variant === 'desktop' && (
        <div className="mt-5 space-y-4">
          {enable3D ? (
            <Suspense fallback={svgPreview}>
              <SubjectStage3D
                subject={subject}
                reducedMotion={reducedMotion}
                fallback={svgPreview}
              />
            </Suspense>
          ) : (
            svgPreview
          )}

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#20283D]/55">
              {subject.category}
            </p>
            <h3 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#20283D] sm:text-3xl">
              {subject.name}
            </h3>
          </div>
        </div>
      )}

      <p className="mt-3 text-sm leading-relaxed text-[#20283D]/80">{subject.summary}</p>

      {/* Selective Dark Technical Surface for Code Preview */}
      <div className="mt-5 border border-[#20283D] bg-[#20283D] p-4 text-[#F2EFE7]">
        <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#D9D5CB]/75">
          <span>Technical Preview</span>
          <span className="text-[#D8785B]">{subject.shortCode}</span>
        </div>
        <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-[#F2EFE7]">
          <code>{subject.codePreview.join('\n')}</code>
        </pre>
      </div>

      {/* Focus Areas */}
      <div className="mt-5 border-t border-[#D9D5CB] pt-4">
        <h4 className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#20283D]/60">
          Core Focus Areas
        </h4>
        <ul className="mt-2.5 space-y-2">
          {subject.focusAreas.map((area) => (
            <li key={area} className="flex items-center gap-2.5 text-sm text-[#20283D]">
              <span
                className="h-1.5 w-1.5 shrink-0"
                style={{ backgroundColor: subject.secondaryTone }}
                aria-hidden="true"
              />
              <span>{area}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 flex items-start gap-2.5 border-t border-[#D9D5CB] pt-4 text-xs leading-relaxed text-[#20283D]/65">
        <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4059C7]" aria-hidden="true" />
        <span>
          Day 1 demonstration preview. Live problem sets and code execution for{' '}
          <span className="font-medium text-[#20283D]">{subject.shortCode}</span> will
          connect to Spring Boot &amp; MySQL in upcoming phases.
        </span>
      </div>
    </div>
  );
}

function TiltSubjectCard({
  subject,
  isActive,
  isWide,
  enableTilt,
  onSelect,
  children,
}) {
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = (event) => {
    if (!enableTilt || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-y * 5).toFixed(2)),
      ry: Number((x * 6).toFixed(2)),
    });
  };

  const handleMouseLeave = () => {
    if (tilt.rx !== 0 || tilt.ry !== 0) {
      setTilt({ rx: 0, ry: 0 });
    }
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        enableTilt
          ? {
              transform: `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition:
                tilt.rx === 0 && tilt.ry === 0
                  ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'transform 80ms linear',
            }
          : undefined
      }
      className={[
        'group relative flex flex-col border transition-all duration-200 will-change-transform',
        isWide ? 'sm:col-span-2' : '',
        isActive
          ? 'border-[#4059C7] bg-white shadow-[0_14px_30px_-18px_rgba(32,40,61,0.28)]'
          : 'border-[#D9D5CB] bg-white/80 hover:border-[#20283D]/50 hover:bg-white',
      ].join(' ')}
    >
      {/* Architectural top accent rule */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full transition-opacity duration-200"
        style={{
          backgroundColor: isActive ? '#4059C7' : subject.primaryTone,
          opacity: isActive ? 1 : 0.45,
        }}
      />

      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isActive}
        aria-expanded={isActive}
        className="flex w-full flex-1 flex-col justify-between p-4 text-left sm:p-5"
      >
        <div className="flex w-full items-start justify-between gap-3">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#20283D]/60">
              {subject.index} · {subject.category}
            </span>
            <h3 className="mt-1.5 font-serif text-xl font-semibold tracking-tight text-[#20283D]">
              {subject.name}
            </h3>
          </div>

          <div className="shrink-0 border border-[#D9D5CB] bg-[#F2EFE7] p-2 transition-transform duration-200 group-hover:-translate-y-0.5">
            <SubjectIllustration
              subjectId={subject.id}
              primary={subject.primaryTone}
              secondary={subject.secondaryTone}
            />
          </div>
        </div>

        <div className="mt-4 flex w-full items-center justify-between gap-2 border-t border-[#D9D5CB]/80 pt-3">
          <code className="truncate font-mono text-xs text-[#4059C7]">
            {subject.motif}
          </code>

          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#20283D]/65 group-hover:text-[#20283D]">
            <span className="hidden sm:inline">{isActive ? 'Selected' : 'Inspect'}</span>
            <ArrowRight
              className={[
                'hidden h-3.5 w-3.5 transition-transform duration-150 lg:block',
                isActive ? 'translate-x-0.5 text-[#4059C7]' : 'group-hover:translate-x-0.5',
              ].join(' ')}
              aria-hidden="true"
            />
            <ChevronDown
              className={[
                'h-4 w-4 transition-transform duration-150 lg:hidden',
                isActive ? 'rotate-180 text-[#4059C7]' : '',
              ].join(' ')}
              aria-hidden="true"
            />
          </span>
        </div>
      </button>

      {children}
    </div>
  );
}

export default function SubjectExplorer({ highlightStage = false }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSubjectId, setSelectedSubjectId] = useState(DEMO_SUBJECTS[0].id);
  const [enableTilt, setEnableTilt] = useState(false);
  const [enableDesktop3D, setEnableDesktop3D] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const hoverMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const desktopMq = window.matchMedia('(min-width: 1024px)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const webgl = checkWebGL();

    const syncCapabilities = () => {
      setReducedMotion(motionMq.matches);
      setEnableTilt(hoverMq.matches && !motionMq.matches);
      setEnableDesktop3D(desktopMq.matches && webgl);
    };

    syncCapabilities();
    hoverMq.addEventListener('change', syncCapabilities);
    desktopMq.addEventListener('change', syncCapabilities);
    motionMq.addEventListener('change', syncCapabilities);

    return () => {
      hoverMq.removeEventListener('change', syncCapabilities);
      desktopMq.removeEventListener('change', syncCapabilities);
      motionMq.removeEventListener('change', syncCapabilities);
    };
  }, []);

  const visibleSubjects = useMemo(() => {
    if (selectedCategory === 'All') {
      return DEMO_SUBJECTS;
    }
    return DEMO_SUBJECTS.filter((subject) => subject.category === selectedCategory);
  }, [selectedCategory]);

  const activeSubject = useMemo(() => {
    return (
      visibleSubjects.find((s) => s.id === selectedSubjectId) ||
      visibleSubjects[0] ||
      DEMO_SUBJECTS[0]
    );
  }, [visibleSubjects, selectedSubjectId]);

  const handleCategoryChange = (category) => {
    setSelectedCategory(category);
    const matching =
      category === 'All'
        ? DEMO_SUBJECTS
        : DEMO_SUBJECTS.filter((s) => s.category === category);

    if (matching.length > 0 && !matching.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(matching[0].id);
    }
  };

  return (
    <section aria-labelledby="subjects-heading" className="space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#D8785B]">
            11 Disciplines · Static Day 1 Preview
          </p>
          <h2
            id="subjects-heading"
            className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-[#20283D] sm:text-4xl"
          >
            Subject Architecture
          </h2>
        </div>

        {/* Category Filter Bar */}
        <div
          role="tablist"
          aria-label="Filter subjects by category"
          className="flex flex-wrap gap-2"
        >
          {SUBJECT_CATEGORIES.map((category) => {
            const isSelected = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleCategoryChange(category)}
                className={[
                  'min-h-[44px] px-4 py-2 font-mono text-xs uppercase tracking-wider transition-colors duration-150',
                  isSelected
                    ? 'border border-[#4059C7] bg-[#4059C7] font-medium text-white'
                    : 'border border-[#D9D5CB] bg-white text-[#20283D]/75 hover:border-[#20283D] hover:text-[#20283D]',
                ].join(' ')}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive Split: Subject Index + Architectural Subject Dossier */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
          {visibleSubjects.map((subject) => {
            const isActive = activeSubject.id === subject.id;
            const isWide = selectedCategory === 'All' && subject.featured;

            return (
              <TiltSubjectCard
                key={subject.id}
                subject={subject}
                isActive={isActive}
                isWide={isWide}
                enableTilt={enableTilt}
                onSelect={() => setSelectedSubjectId(subject.id)}
              >
                {isActive && (
                  <div className="lg:hidden">
                    <SubjectDossier
                      subject={subject}
                      variant="mobile"
                      enable3D={false}
                      reducedMotion={reducedMotion}
                    />
                  </div>
                )}
              </TiltSubjectCard>
            );
          })}
        </div>

        {/* Desktop Sticky Architectural Subject Dossier */}
        <article
          id="subject-preview-stage"
          aria-live="polite"
          className={[
            'hidden border bg-white p-6 shadow-[0_20px_48px_-28px_rgba(32,40,61,0.22)] transition-all duration-300 lg:sticky lg:top-24 lg:col-span-5 lg:block',
            highlightStage
              ? 'border-[#4059C7] ring-2 ring-[#4059C7]/25'
              : 'border-[#D9D5CB]',
          ].join(' ')}
        >
          <SubjectDossier
            subject={activeSubject}
            variant="desktop"
            enable3D={enableDesktop3D}
            reducedMotion={reducedMotion}
          />
        </article>
      </div>
    </section>
  );
}
