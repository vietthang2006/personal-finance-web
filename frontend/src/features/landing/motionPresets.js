/**
 * Centralized Motion for React presets for the FINP Public Landing Page.
 * Calm, confident, editorial fintech motion language:
 * - Zero elastic/bouncy gimmicks on financial content.
 * - Transform + opacity + SVG path drawing only (GPU-composited).
 * - All durations & easings sourced here instead of scattered inline.
 */

export const FINP_EASE = [0.22, 1, 0.36, 1];

export const FINP_TIMING = {
  micro: 0.16,
  reveal: 0.48,
  frame: 0.78,
  chart: 1.05,
  stagger: 0.08,
};

export const FINP_SPRING = {
  type: "spring",
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

export const VIEWPORT_ONCE = {
  once: false,
  amount: 0.15,
};

export const fadeIn = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: FINP_TIMING.reveal, ease: FINP_EASE },
  },
};

export const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: FINP_TIMING.reveal, ease: FINP_EASE },
  },
};

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: FINP_TIMING.reveal, ease: FINP_EASE },
  },
};

export const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: FINP_TIMING.stagger,
      delayChildren: 0.05,
    },
  },
};

export const productFrameReveal = {
  hidden: { opacity: 0, y: 28, scale: 0.975 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: FINP_TIMING.frame, ease: FINP_EASE },
  },
};

export const cardReveal = {
  hidden: { opacity: 0, y: 22, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.54, ease: FINP_EASE },
  },
};

export const featureCopyReveal = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: FINP_EASE },
  },
};
