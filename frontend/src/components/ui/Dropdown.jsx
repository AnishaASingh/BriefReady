import { useState, useRef, useEffect } from 'react';

export function Dropdown({ trigger, children, align = 'right', className = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div className="relative inline-block" ref={ref}>
      <div onClick={() => setOpen((o) => !o)} className="cursor-pointer">
        {trigger}
      </div>
      {open && (
        <div
          className={`absolute z-40 mt-2 w-64 br-surface rounded-xl shadow-lg py-1.5 ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${className}`}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function DropdownItem({ icon: Icon, label, sublabel, onClick, danger = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-sm transition-colors cursor-pointer ${
        danger
          ? 'text-rose-600 hover:bg-rose-50'
          : 'br-text-primary hover:bg-[var(--bg-hover)]'
      }`}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0 opacity-80" />}
      <div className="min-w-0">
        <div className="font-medium truncate">{label}</div>
        {sublabel && <div className="text-[11px] br-text-muted truncate">{sublabel}</div>}
      </div>
    </button>
  );
}
