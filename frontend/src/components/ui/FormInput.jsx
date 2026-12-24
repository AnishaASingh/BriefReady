import { Upload, X, FileText } from 'lucide-react';

export function FormField({ label, required = false, hint, error, children, className = '' }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="block text-xs font-semibold br-text-primary tracking-wide">
          {label}
          {required && <span className="text-rose-500 ml-1">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-rose-600">{error}</p>
      ) : (
        hint && <p className="text-xs br-text-muted">{hint}</p>
      )}
    </div>
  );
}

const controlBase =
  'w-full rounded-lg border br-border bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm br-text-primary placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--brand-primary)] focus:ring-2 focus:ring-[var(--brand-primary)]/15 focus:outline-none disabled:opacity-60';

export function Input({ className = '', ...props }) {
  return <input className={`${controlBase} ${className}`} {...props} />;
}

export function Textarea({ className = '', rows = 4, ...props }) {
  return <textarea rows={rows} className={`${controlBase} resize-y ${className}`} {...props} />;
}

export function Select({ children, className = '', ...props }) {
  return (
    <select className={`${controlBase} ${className}`} {...props}>
      {children}
    </select>
  );
}

export function FileDropzone({ files = [], onAddFiles, onRemoveFile }) {
  const handleChange = (e) => {
    const selected = Array.from(e.target.files || []).map((file) => ({
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      size: file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`,
      type: file.type || 'application/octet-stream',
    }));
    if (selected.length) onAddFiles?.(selected);
    e.target.value = '';
  };

  return (
    <div className="space-y-2.5">
      <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed br-border bg-[var(--bg-subtle)]/50 px-4 py-6 text-center cursor-pointer hover:border-[#4F46E5] hover:bg-[#EEF2FF]/40 transition-colors">
        <div className="h-10 w-10 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center">
          <Upload className="h-5 w-5" />
        </div>
        <div>
          <span className="text-sm font-medium br-text-primary">Click to attach client files</span>
          <p className="text-xs br-text-muted mt-0.5">
            PDF, DOCX, images, or spreadsheets (UI preview — uploaded to FastAPI once connected)
          </p>
        </div>
        <input type="file" multiple className="hidden" onChange={handleChange} />
      </label>

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex items-center justify-between gap-2 rounded-lg border br-border px-3 py-2 bg-[var(--bg-surface)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="h-4 w-4 text-[#4F46E5] shrink-0" />
                <span className="text-xs font-medium br-text-primary truncate">{file.name}</span>
                <span className="text-[11px] br-text-muted shrink-0">{file.size}</span>
              </div>
              {onRemoveFile && (
                <button
                  type="button"
                  onClick={() => onRemoveFile(file.id)}
                  className="p-1 rounded br-text-muted hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
