import type { Transition } from "motion/react"

/** Física de movimento centralizada. Molas para objetos táteis; ease suave para layout e navegação. */
export const MOTION = {
  smoothEase: [0.22, 1, 0.36, 1] as const,
  exitEase: [0.4, 0, 1, 1] as const,
  springPop: { type: "spring", stiffness: 420, damping: 22, mass: 0.75 } satisfies Transition,
  springTab: { type: "spring", stiffness: 460, damping: 36 } satisfies Transition,
  springDrawer: { type: "spring", stiffness: 360, damping: 32 } satisfies Transition,
  springGentle: { type: "spring", stiffness: 280, damping: 26 } satisfies Transition,
  springDrop: { type: "spring", stiffness: 380, damping: 16, mass: 0.85 } satisfies Transition,
}

export const viewTransition: Transition = { duration: 0.18, ease: MOTION.smoothEase }
export const viewVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6, transition: { duration: 0.12, ease: MOTION.exitEase } },
}
