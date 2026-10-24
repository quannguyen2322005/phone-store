export const MOTION_DURATION = Object.freeze({
  fast: 0.15,
  normal: 0.22,
  slow: 0.3,
});

export const MOTION_EASING = [0.22, 1, 0.36, 1];

const transition = { duration: MOTION_DURATION.normal, ease: MOTION_EASING };
const reducedTransition = { duration: MOTION_DURATION.fast, ease: MOTION_EASING };

export const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition },
};

export const slideUp = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition },
};

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.98 },
  visible: { opacity: 1, scale: 1, transition },
};

export function getMotionVariants(shouldReduceMotion) {
  if (!shouldReduceMotion) return { fadeIn, slideUp, scaleIn };

  const reducedFade = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: reducedTransition },
  };

  return { fadeIn: reducedFade, slideUp: reducedFade, scaleIn: reducedFade };
}
