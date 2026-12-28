import { memo, useEffect, useRef, useState } from 'react';
import {
  motion,
  useAnimation,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';

export const Ripple = memo(function Ripple({
  mainCircleSize = 210,
  mainCircleOpacity = 0.48,
  numCircles = 7,
  className = '',
}) {
  return (
    <div
      aria-hidden="true"
      className={[
        'pointer-events-none absolute inset-0 select-none [mask-image:linear-gradient(to_bottom,black_65%,transparent)]',
        className,
      ].join(' ')}
    >
      {Array.from({ length: numCircles }, (_, i) => {
        const size = mainCircleSize + i * 68;
        const opacity = Math.max(0.1, mainCircleOpacity - i * 0.055);
        const borderStyle = i === numCircles - 1 ? 'dashed' : 'solid';

        return (
          <div
            key={i}
            className="animate-ripple absolute top-1/2 left-1/2 rounded-full border border-[#D95D24]/45 bg-[#D95D24]/[0.04]"
            style={{
              width: `${size}px`,
              height: `${size}px`,
              opacity,
              borderStyle,
              borderWidth: '1.5px',
              '--i': i,
              '--duration': '2.6s',
            }}
          />
        );
      })}
    </div>
  );
});

export const OrbitingCircles = memo(function OrbitingCircles({
  className = '',
  children,
  reverse = false,
  duration = 20,
  delay = 10,
  radius = 50,
  path = true,
  iconSize = 38,
}) {
  return (
    <>
      {path && (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute inset-0 size-full"
        >
          <circle
            className="stroke-[#18181B]/18 stroke-1"
            cx="50%"
            cy="50%"
            r={radius}
            fill="none"
          />
        </svg>
      )}
      <div
        style={{
          '--duration': duration,
          '--radius': radius,
          animationDelay: `-${delay}s`,
          width: `${iconSize}px`,
          height: `${iconSize}px`,
        }}
        className={[
          'absolute top-1/2 left-1/2 -mt-[19px] -ml-[19px] flex transform-gpu items-center justify-center rounded-full',
          reverse ? 'animate-orbit-reverse' : 'animate-orbit',
          className,
        ].join(' ')}
      >
        {children}
      </div>
    </>
  );
});

export const TechOrbitDisplay = memo(function TechOrbitDisplay({
  iconsArray,
  text = 'CodeArena',
}) {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-full min-h-[420px] w-full flex-col items-center justify-center overflow-hidden"
    >
      <span className="pointer-events-none z-10 bg-gradient-to-b from-[#18181B] to-[#18181B]/30 bg-clip-text text-center font-display text-5xl leading-none font-bold tracking-[-0.03em] whitespace-pre-wrap text-transparent xl:text-6xl">
        {text}
      </span>

      {iconsArray.map((item, idx) => (
        <OrbitingCircles
          key={item.id || idx}
          className={item.className}
          duration={item.duration}
          delay={item.delay}
          radius={item.radius}
          path={item.path}
          reverse={item.reverse}
          iconSize={item.iconSize || 38}
        >
          {item.component()}
        </OrbitingCircles>
      ))}
    </div>
  );
});

export const BoxReveal = memo(function BoxReveal({
  children,
  boxColor = '#D95D24',
  duration = 0.38,
  delay = 0,
  width = 'fit-content',
  className = '',
  immediate = false,
}) {
  const shouldReduceMotion = useReducedMotion();
  const mainControls = useAnimation();
  const slideControls = useAnimation();
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  const [revealDone, setRevealDone] = useState(false);

  const shouldReveal = immediate || isInView;

  useEffect(() => {
    if (shouldReduceMotion) {
      return undefined;
    }

    if (shouldReveal) {
      slideControls.start('visible');
      mainControls.start('visible');
    }

    // Safe fallback: ensure essential content and form controls can never remain
    // hidden or covered even if IntersectionObserver or motion stalls on mobile.
    const fallbackMs = Math.max(450, Math.round((delay + duration + 0.25) * 1000));
    const timer = window.setTimeout(() => {
      slideControls.set('visible');
      mainControls.set('visible');
      setRevealDone(true);
    }, fallbackMs);

    return () => window.clearTimeout(timer);
  }, [delay, duration, mainControls, shouldReduceMotion, shouldReveal, slideControls]);

  if (shouldReduceMotion) {
    return (
      <div className={className} style={{ width }}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      style={{ position: 'relative', width, overflow: revealDone ? 'visible' : 'hidden' }}
      className={className}
    >
      <motion.div
        variants={{
          hidden: { opacity: 0, y: 12 },
          visible: { opacity: 1, y: 0 },
        }}
        initial={immediate ? 'visible' : 'hidden'}
        animate={mainControls}
        transition={{ duration, delay: delay + 0.04, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>

      {!revealDone && (
        <motion.div
          aria-hidden="true"
          data-testid="box-reveal-overlay"
          className="pointer-events-none"
          variants={{
            hidden: { left: 0, opacity: 1 },
            visible: { left: '100%', opacity: 0 },
          }}
          initial="hidden"
          animate={slideControls}
          transition={{ duration, delay, ease: 'easeIn' }}
          onAnimationComplete={() => setRevealDone(true)}
          style={{
            position: 'absolute',
            top: 4,
            bottom: 4,
            left: 0,
            right: 0,
            zIndex: 20,
            background: boxColor,
            borderRadius: '4px',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
});

export function GlowInput({ children, className = '' }) {
  const shouldReduceMotion = useReducedMotion();
  const radius = 135;
  const [visible, setVisible] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const spotlight = useMotionTemplate`radial-gradient(${
    visible && !shouldReduceMotion ? `${radius}px` : '0px'
  } circle at ${mouseX}px ${mouseY}px, #D95D24, transparent 78%)`;

  function handleMouseMove(event) {
    if (shouldReduceMotion) return;
    const { left, top } = event.currentTarget.getBoundingClientRect();
    mouseX.set(event.clientX - left);
    mouseY.set(event.clientY - top);
  }

  return (
    <motion.div
      style={{ background: spotlight }}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      className={[
        'group/input rounded-[10px] p-[2px] transition duration-300',
        className,
      ].join(' ')}
    >
      {children}
    </motion.div>
  );
}

export function BottomGradient() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-px block h-px w-full bg-gradient-to-r from-transparent via-[#FDBA74] to-transparent opacity-0 transition duration-500 group-hover/btn:opacity-100"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 -bottom-px mx-auto block h-px w-1/2 bg-gradient-to-r from-transparent via-[#D95D24] to-transparent opacity-0 blur-sm transition duration-500 group-hover/btn:opacity-100"
      />
    </>
  );
}

function OrbitBadge({ children, title }) {
  return (
    <div
      title={title}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6E0D6] bg-[#FDFBF7] shadow-xs"
    >
      {children}
    </div>
  );
}

export function CodeArenaOrbitDisplay({ text = 'CodeArena' }) {
  return <TechOrbitDisplay iconsArray={ORBIT_ICONS} text={text} />;
}

const ORBIT_ICONS = [
  {
    id: 'java',
    radius: 95,
    duration: 14,
    delay: 0,
    path: true,
    component: () => (
      <OrbitBadge title="Java">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path
            d="M8.5 16.5c3.5.9 7.8.4 9.5-.8M7.5 14c3.8.9 7.7.6 9.5-.4M10 19.5c2.5.4 5.8.2 7.5-.6"
            stroke="#D95D24"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M12.5 5.2c1.2 1.2-1.4 2.4-.2 3.8M15 4.5c1.1 1.3-1 2.5.1 4"
            stroke="#18181B"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M17.5 12h1.3a1.7 1.7 0 0 1 0 3.4H17"
            stroke="#18181B"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </OrbitBadge>
    ),
  },
  {
    id: 'python',
    radius: 95,
    duration: 14,
    delay: 7,
    path: false,
    component: () => (
      <OrbitBadge title="Python">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path
            d="M12 4c-2.6 0-4 1.1-4 2.8V9h4v1H6.8C5.2 10 4 11.2 4 13s1.2 3 2.8 3H8v-1.8C8 12.6 9.3 11.5 11 11.5h3c1.1 0 2-.9 2-2V6.8C16 5.1 14.6 4 12 4Z"
            fill="#18181B"
          />
          <path
            d="M12 20c2.6 0 4-1.1 4-2.8V15h-4v-1h5.2c1.6 0 2.8-1.2 2.8-3s-1.2-3-2.8-3H16v1.8c0 1.6-1.3 2.7-3 2.7h-3c-1.1 0-2 .9-2 2v2.7C8 18.9 9.4 20 12 20Z"
            fill="#D95D24"
          />
          <circle cx="10" cy="6.6" r="0.9" fill="#FDFBF7" />
          <circle cx="14" cy="17.4" r="0.9" fill="#FDFBF7" />
        </svg>
      </OrbitBadge>
    ),
  },
  {
    id: 'cpp',
    radius: 145,
    duration: 19,
    delay: 2,
    reverse: true,
    path: true,
    component: () => (
      <OrbitBadge title="C++">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <polygon
            points="12,3.5 19.5,7.8 19.5,16.2 12,20.5 4.5,16.2 4.5,7.8"
            stroke="#18181B"
            strokeWidth="1.6"
            fill="#FAF7F2"
          />
          <text
            x="12"
            y="14.2"
            textAnchor="middle"
            fill="#D95D24"
            fontFamily="monospace"
            fontSize="7.5"
            fontWeight="700"
          >
            C++
          </text>
        </svg>
      </OrbitBadge>
    ),
  },
  {
    id: 'javascript',
    radius: 145,
    duration: 19,
    delay: 8.5,
    reverse: true,
    path: false,
    component: () => (
      <OrbitBadge title="JavaScript">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <rect x="4" y="4" width="16" height="16" rx="3" fill="#F5C542" />
          <text
            x="13"
            y="16.5"
            textAnchor="middle"
            fill="#18181B"
            fontFamily="sans-serif"
            fontSize="9"
            fontWeight="800"
          >
            JS
          </text>
        </svg>
      </OrbitBadge>
    ),
  },
  {
    id: 'html5',
    radius: 145,
    duration: 19,
    delay: 15,
    reverse: true,
    path: false,
    component: () => (
      <OrbitBadge title="HTML5">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path d="M5 4h14l-1.3 13.8L12 20l-5.7-2.2L5 4Z" fill="#D95D24" />
          <path
            d="M15.5 8H8.7l.3 3.2h6.2l-.5 4.2-2.7.9-2.7-.9-.2-1.8"
            stroke="#FDFBF7"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </OrbitBadge>
    ),
  },
  {
    id: 'css3',
    radius: 195,
    duration: 24,
    delay: 0,
    path: true,
    component: () => (
      <OrbitBadge title="CSS3">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path d="M5 4h14l-1.3 13.8L12 20l-5.7-2.2L5 4Z" fill="#2563EB" />
          <path
            d="M8.5 8h7l-.3 3.2H9.8l.2 2.4h4.8l-.4 2.4-2.4.8-2.4-.8"
            stroke="#FDFBF7"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </OrbitBadge>
    ),
  },
  {
    id: 'dbms',
    radius: 195,
    duration: 24,
    delay: 8,
    path: false,
    component: () => (
      <OrbitBadge title="MySQL / DBMS">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <ellipse cx="12" cy="7" rx="6" ry="2.5" stroke="#18181B" strokeWidth="1.6" />
          <path
            d="M6 7v10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7"
            stroke="#18181B"
            strokeWidth="1.6"
          />
          <path
            d="M6 12c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5"
            stroke="#D95D24"
            strokeWidth="1.6"
          />
        </svg>
      </OrbitBadge>
    ),
  },
  {
    id: 'git',
    radius: 195,
    duration: 24,
    delay: 16,
    path: false,
    component: () => (
      <OrbitBadge title="Git">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <rect
            x="12"
            y="3.5"
            width="12"
            height="12"
            rx="2.5"
            transform="rotate(45 12 3.5)"
            fill="#D95D24"
          />
          <circle cx="10.2" cy="9.5" r="1.4" fill="#FDFBF7" />
          <circle cx="10.2" cy="14.8" r="1.4" fill="#FDFBF7" />
          <circle cx="14.5" cy="12" r="1.4" fill="#FDFBF7" />
          <path
            d="M10.2 9.5v5.3M10.2 9.5l4.3 2.5"
            stroke="#FDFBF7"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </OrbitBadge>
    ),
  },
];
