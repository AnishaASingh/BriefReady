import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';

export const EASE_PREMIUM = [0.22, 1, 0.36, 1];

export const PAGE_VARIANTS = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.26, ease: EASE_PREMIUM },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.16, ease: EASE_PREMIUM },
  },
};

export const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04, delayChildren: 0.02 },
  },
};

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_PREMIUM },
  },
};

export function PageTransition({ children, className = '' }) {
  return (
    <motion.div
      variants={PAGE_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGroup({ children, className = '' }) {
  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="show"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }) {
  return (
    <motion.div variants={STAGGER_ITEM} className={className}>
      {children}
    </motion.div>
  );
}

export function AnimatedPanel({ activeKey, children, className = '' }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={activeKey}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.2, ease: EASE_PREMIUM }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Shown strictly while a genuine AI API request is in flight.
 * Never mount this component when no analysis is actively running.
 */
export function AIProcessingIndicator({ label = 'Analyzing client request with configured AI provider...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="relative overflow-hidden rounded-xl border border-[var(--brand-soft-border)] bg-[var(--brand-soft)]/55 px-4 py-3.5"
    >
      <div className="br-ai-scan pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative flex items-center gap-3">
        <span className="h-8 w-8 rounded-lg bg-[var(--bg-surface)] border border-[var(--brand-soft-border)] flex items-center justify-center shrink-0">
          <Sparkles className="h-4 w-4 text-[var(--brand-primary)]" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-semibold br-text-primary">{label}</div>
          <div className="text-[11px] br-text-muted mt-0.5">
            Validating structured JSON and checking every source phrase against the original request.
          </div>
        </div>
      </div>
    </div>
  );
}
