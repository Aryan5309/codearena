import { motion, useReducedMotion } from 'motion/react';

export default function CodeArenaHeroArtwork() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: shouldReduceMotion ? 0 : 0.65,
        delay: shouldReduceMotion ? 0 : 0.16,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="pointer-events-none relative mx-auto w-full max-w-[1440px] select-none overflow-hidden"
    >
      <img
        src="/hero-arena-illustration.jpg"
        alt="Illustrated CodeArena coding amphitheater with students solving challenges across subjects"
        loading="eager"
        decoding="async"
        draggable={false}
        style={{
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 9%, black 100%)',
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 9%, black 100%)',
        }}
        className="block aspect-[1344/601] w-full object-contain object-bottom sm:aspect-auto sm:h-[290px] sm:object-cover md:h-auto lg:max-h-[470px] lg:object-contain xl:max-h-[540px]"
      />
    </motion.div>
  );
}
