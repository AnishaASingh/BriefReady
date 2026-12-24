import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';

/**
 * Honest, refined development state for planned BriefReady modules (3–8 analytics).
 * Never displays fabricated records, fake statistics, or simulated non-functional actions.
 */
export function PlannedModulePage({
  moduleNumber,
  title,
  icon: Icon,
  summary,
  capabilities = [],
  governanceRule,
}) {
  const navigate = useNavigate();

  return (
    <div className="max-w-3xl space-y-8 br-enter">
      <header className="space-y-3 pb-6 border-b br-border">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="br-label-eyebrow">Module {moduleNumber}</span>
          <StatusBadge label="Coming next" dot />
        </div>
        <div className="flex items-start gap-3.5">
          {Icon && (
            <div className="h-11 w-11 rounded-xl border br-border bg-[var(--bg-surface)] flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
              <Icon className="h-5 w-5 text-[var(--brand-primary)]" strokeWidth={1.8} />
            </div>
          )}
          <div className="space-y-1.5">
            <h1 className="br-editorial-heading text-4xl br-text-primary leading-tight">
              {title}
            </h1>
            <p className="text-sm br-text-secondary leading-relaxed max-w-2xl">{summary}</p>
          </div>
        </div>
      </header>

      <section className="br-surface rounded-xl p-6 space-y-4">
        <div className="br-label-eyebrow">What this module will deliver</div>
        <ul className="space-y-2.5">
          {capabilities.map((cap) => (
            <li key={cap} className="flex items-start gap-2.5 text-sm br-text-primary">
              <Check className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" strokeWidth={2.2} />
              <span>{cap}</span>
            </li>
          ))}
        </ul>
      </section>

      {governanceRule && (
        <div className="rounded-xl border br-border bg-[var(--bg-sidebar)] px-5 py-4 text-xs br-text-secondary leading-relaxed">
          <strong className="br-text-primary">Design commitment:</strong> {governanceRule}
        </div>
      )}

      <div className="rounded-xl border border-dashed br-border px-5 py-4 text-xs br-text-muted leading-relaxed">
        No placeholder datasets, fabricated metrics, or non-functional buttons are shown here. Use the live <strong className="br-text-secondary">Projects</strong> and <strong className="br-text-secondary">Requirement Intelligence</strong> modules in the meantime.
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button iconRight={ArrowRight} onClick={() => navigate('/projects')}>
          Open projects
        </Button>
        <Button variant="secondary" onClick={() => navigate('/requirements')}>
          Open Requirement Intelligence
        </Button>
      </div>
    </div>
  );
}
