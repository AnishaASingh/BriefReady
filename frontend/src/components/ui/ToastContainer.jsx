import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EASE_PREMIUM } from './MotionPrimitives';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  const styles = {
    success: { icon: CheckCircle2, border: 'border-emerald-200 dark:border-emerald-500/30', text: 'text-emerald-700 dark:text-emerald-300' },
    warning: { icon: AlertTriangle, border: 'border-amber-200 dark:border-amber-500/30', text: 'text-amber-700 dark:text-amber-300' },
    info: { icon: Info, border: 'border-[var(--brand-soft-border)]', text: 'text-[var(--brand-primary)]' },
  };

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[340px] max-w-[calc(100vw-2rem)] pointer-events-none"
      role="region"
      aria-label="Notifications"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const cfg = styles[toast.type] || styles.info;
          const Icon = cfg.icon;
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.97 }}
              transition={{ duration: 0.22, ease: EASE_PREMIUM }}
              className={`pointer-events-auto br-surface flex items-start gap-2.5 rounded-xl border ${cfg.border} px-3.5 py-3 shadow-lg`}
            >
              <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${cfg.text}`} />
              <p className="text-xs font-medium br-text-primary flex-1 leading-relaxed">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="br-text-muted hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
