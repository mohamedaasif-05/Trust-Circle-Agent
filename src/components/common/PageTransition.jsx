import { motion, useReducedMotion } from "framer-motion";

// Lightweight route entrance: opacity + translateY only (both GPU-composited),
// 180ms ease-out, and fully disabled when the visitor prefers reduced motion.
export default function PageTransition({ children, className }) {
  const reduce = useReducedMotion();

  if (reduce) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}