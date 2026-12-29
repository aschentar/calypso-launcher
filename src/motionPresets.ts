import { type Transition } from "framer-motion";

// Springs for layout-level movement (pages, card height, dropdown).
export const spring: Transition = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 };

// Horizontal slide: d = 1 moves forward (slides left), d = -1 moves back (slides right).
export const pageVariants = {
  enter: (d: number) => ({ x: d * 36, opacity: 0 }),
  center: { x: 0, opacity: 1, transition: spring },
  exit: (d: number) => ({ x: d * -36, opacity: 0, transition: { duration: 0.15 } }),
};
