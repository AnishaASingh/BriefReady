import { Link } from 'react-router-dom';
import { ChevronRight, Info } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function Breadcrumbs({ items = [] }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs br-text-muted">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5 min-w-0">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 opacity-50 shrink-0" />}
            {item.to && !isLast ? (
              <Link to={item.to} className="hover:text-[#4F46E5] transition-colors truncate">
                {item.label}
              </Link>
            ) : (
              <span className={`${isLast ? 'font-medium br-text-primary' : ''} truncate`}>
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function PageHeader({ title, subtitle, actions, projectSelector = false, className = '' }) {
  const { projects, activeProjectId, setActiveProjectId } = useApp();

  return (
    <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5 ${className}`}>
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight br-text-primary">{title}</h1>
        {subtitle && <p className="text-sm br-text-muted mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {projectSelector && projects.length > 0 && (
          <select
            aria-label="Active project"
            value={activeProjectId || ''}
            onChange={(e) => setActiveProjectId(Number(e.target.value))}
            className="rounded-lg border br-border bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium br-text-primary focus:border-[var(--brand-primary)] focus:outline-none max-w-[260px]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.project_code} · {p.project_name}
              </option>
            ))}
          </select>
        )}
        {actions}
      </div>
    </div>
  );
}

export function PreviewBanner({ text }) {
  if (!text) return null;
  return (
    <div className="mb-5 flex items-start sm:items-center gap-2.5 rounded-xl border border-[var(--brand-soft-border)] bg-[var(--brand-soft)]/60 px-3.5 py-2.5 text-xs br-text-primary">
      <Info className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5 sm:mt-0" />
      <p className="leading-relaxed">{text}</p>
    </div>
  );
}

export function Tabs({ tabs, activeTab, onChange, className = '' }) {
  return (
    <div className={`inline-flex flex-wrap items-center gap-1 rounded-xl p-1 bg-[var(--bg-subtle)] border br-border ${className}`}>
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
              active
                ? 'bg-[var(--bg-surface)] br-text-primary shadow-xs'
                : 'br-text-muted hover:text-[var(--text-primary)]'
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            {tab.label}
            {typeof tab.count === 'number' && (
              <span
                className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  active ? 'bg-[#EEF2FF] text-[#4338CA]' : 'bg-[var(--bg-canvas)] br-text-muted'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
