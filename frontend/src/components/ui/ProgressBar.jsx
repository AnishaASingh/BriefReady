import { motion } from 'framer-motion';

export function ProgressBar({ value = 0, label, showPercent = true, tone = 'indigo', size = 'md' }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const tones = {
    indigo: 'bg-[var(--brand-primary)]',
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
    violet: 'bg-[#7C3AED]',
  };
  const heights = { sm: 'h-1.5', md: 'h-2', lg: 'h-2.5' };

  return (
    <div className="w-full space-y-1.5">
      {(label || showPercent) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label && <span className="font-medium br-text-secondary">{label}</span>}
          {showPercent && <span className="font-semibold br-text-primary tabular-nums">{pct}%</span>}
        </div>
      )}
      <div className={`w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden ${heights[size] || heights.md}`}>
        <motion.div
          className={`h-full rounded-full ${tones[tone] || tones.indigo}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  );
}
