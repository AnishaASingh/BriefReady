export function Card({ children, className = '', padding = 'p-5', hover = false, ...props }) {
  return (
    <div
      className={`br-surface rounded-xl ${padding} ${
        hover ? 'transition-all duration-200 ease-out hover:-translate-y-[1px] hover:border-[var(--border-strong)] hover:shadow-sm' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 mb-4 ${className}`}>
      <div className="min-w-0">
        <h3 className="text-[13.5px] font-semibold br-text-primary tracking-tight">{title}</h3>
        {subtitle && <p className="text-xs br-text-muted mt-0.5 leading-relaxed">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
