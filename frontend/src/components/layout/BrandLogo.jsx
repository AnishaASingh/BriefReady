export function BrandLogo({ collapsed = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none min-w-0">
      <div className="h-8 w-8 shrink-0 rounded-lg bg-[var(--text-primary)] flex items-center justify-center shadow-xs">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M6 4.5C6 3.67157 6.67157 3 7.5 3H16.5C17.3284 3 18 3.67157 18 4.5V19.5C18 20.3284 17.3284 21 16.5 21H7.5C6.67157 21 6 20.3284 6 19.5V4.5Z"
            stroke="var(--bg-surface)"
            strokeWidth="1.9"
          />
          <path d="M9.2 8H14.8" stroke="var(--bg-surface)" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <path d="M9.2 11.8H12.5" stroke="var(--bg-surface)" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <circle cx="15" cy="16.2" r="2.2" fill="#818CF8" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-none">
          <div className="text-[15px] font-bold tracking-tight br-text-primary truncate">
            Brief<span className="text-[var(--brand-primary)]">Ready</span>
          </div>
          <div className="text-[10px] font-medium br-text-muted tracking-wide mt-0.5 truncate">
            Clarity Workspace
          </div>
        </div>
      )}
    </div>
  );
}
