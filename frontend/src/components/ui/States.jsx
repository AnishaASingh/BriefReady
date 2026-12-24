import { Inbox, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({ icon: Icon = Inbox, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-12 rounded-xl border border-dashed br-border bg-[var(--bg-subtle)]/35">
      <div className="h-10 w-10 rounded-lg border br-border bg-[var(--bg-surface)] br-text-muted flex items-center justify-center mb-3 shadow-xs">
        <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
      </div>
      <h4 className="text-sm font-semibold br-text-primary">{title}</h4>
      {description && (
        <p className="text-xs br-text-muted mt-1.5 max-w-md leading-relaxed">{description}</p>
      )}
      {actionLabel && onAction && (
        <Button size="sm" variant="primary" className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="space-y-4 py-6" role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-xs font-medium br-text-muted">
        <Loader2 className="h-3.5 w-3.5 text-[var(--brand-primary)] animate-spin" />
        <span>{label}</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="br-skeleton h-28" />
        <div className="br-skeleton h-28" />
      </div>
      <div className="br-skeleton h-20 w-full" />
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] dark:bg-rose-500/10 dark:border-rose-500/30">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-4.5 w-4.5 text-[#B42318] dark:text-rose-400 shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-semibold text-[#7A271A] dark:text-rose-200">{title}</h4>
          {message && (
            <p className="text-xs text-[#912018] dark:text-rose-300/90 mt-0.5 leading-relaxed">{message}</p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" className="shrink-0" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
