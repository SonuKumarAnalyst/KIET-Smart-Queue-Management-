/**
 * KIET CampusFlow — Centralized Rich Motion Design System
 * Consistent timing, spring physics, and easing curves.
 * Globally wrapped in <MotionConfig reducedMotion="user">.
 */

export const EASE_STANDARD = [0.22, 1, 0.36, 1];
export const EASE_EMPHASIS = [0.16, 1, 0.3, 1];
export const SPRING_SNAPPY = { type: "spring", stiffness: 400, damping: 32 };
export const SPRING_GENTLE = { type: "spring", stiffness: 260, damping: 28 };

export const DURATION = {
  micro: 0.14,
  control: 0.18,
  dropdown: 0.2,
  modal: 0.24,
  drawer: 0.28,
  page: 0.3,
};

export const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.control, ease: EASE_STANDARD } },
  exit: { opacity: 0, transition: { duration: DURATION.micro } },
};

export const fadeUp = {
  initial: { opacity: 0, y: 14 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.page, ease: EASE_STANDARD },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: DURATION.micro, ease: EASE_STANDARD },
  },
};

export const fadeDown = {
  initial: { opacity: 0, y: -12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.modal, ease: EASE_STANDARD },
  },
  exit: { opacity: 0, y: -8, transition: { duration: DURATION.micro } },
};

export const scaleIn = {
  initial: { opacity: 0, scale: 0.95 },
  animate: {
    opacity: 1,
    scale: 1,
    transition: { duration: DURATION.modal, ease: EASE_STANDARD },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: { duration: DURATION.micro },
  },
};

export const slideInRight = {
  initial: { x: "100%" },
  animate: { x: 0, transition: { duration: DURATION.drawer, ease: EASE_EMPHASIS } },
  exit: { x: "100%", transition: { duration: 0.2, ease: EASE_STANDARD } },
};

export const slideInLeft = {
  initial: { x: "-100%" },
  animate: { x: 0, transition: { duration: DURATION.drawer, ease: EASE_EMPHASIS } },
  exit: { x: "-100%", transition: { duration: 0.2, ease: EASE_STANDARD } },
};

export const pageTransition = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.page, ease: EASE_STANDARD },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: DURATION.control, ease: EASE_STANDARD },
  },
};

export const tabTransition = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: EASE_STANDARD },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.14, ease: EASE_STANDARD },
  },
};

export const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
    },
  },
};

export const staggerItem = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.26, ease: EASE_STANDARD },
  },
};

export const modalBackdrop = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.16 } },
};

export const modalPanel = {
  initial: { opacity: 0, scale: 0.96, y: 10 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: DURATION.modal, ease: EASE_EMPHASIS },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 6,
    transition: { duration: 0.16, ease: EASE_STANDARD },
  },
};

export const messageEntrance = {
  initial: { opacity: 0, y: 8, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.2, ease: EASE_STANDARD },
  },
};

export const cardHover = {
  y: -2,
  transition: { duration: DURATION.control, ease: EASE_STANDARD },
};

export const buttonTap = { scale: 0.985 };
