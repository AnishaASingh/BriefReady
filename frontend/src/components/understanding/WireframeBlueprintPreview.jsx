/**
 * Reusable editorial wireframe-style layout templates for BriefReady Visual Project Blueprint.
 * Clearly depicts PROPOSED structural wireframes — NEVER a finished or approved website.
 */
function WireBlock({ label, className = '', tone = 'default' }) {
  const styles = {
    default: 'border br-border bg-[var(--bg-subtle)]/70',
    accent: 'border border-dashed border-[var(--brand-soft-border)] bg-[var(--brand-soft)]/55',
    warn: 'border border-dashed border-[#FEDF89] bg-[#FFFAEB] dark:bg-amber-500/10',
  };
  return (
    <div className={`rounded-lg px-3 py-2 flex items-center justify-center text-[10.5px] font-medium br-text-muted text-center ${styles[tone] || styles.default} ${className}`}>
      {label}
    </div>
  );
}

export function WireframeBlueprintPreview({ screen }) {
  if (!screen) return null;
  const t = screen.template || 'generic';

  return (
    <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] overflow-hidden">
      {/* Blueprint browser chrome */}
      <div className="px-4 py-2 border-b border-dashed br-border bg-[var(--bg-sidebar)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
          <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
          <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
          <span className="ml-2 text-[10.5px] font-mono br-text-muted">
            blueprint://{screen.id}
          </span>
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--brand-text)]">
          Proposed wireframe · Not a live site
        </span>
      </div>

      {/* Template body */}
      <div className="p-5 space-y-3 min-h-[260px]">
        {t === 'home' && (
          <>
            <WireBlock label="Header · Brand & Navigation" className="h-10" />
            <WireBlock label="Hero Section · Value Proposition & Primary Action" tone="accent" className="h-28" />
            <div className="grid grid-cols-3 gap-3">
              <WireBlock label="Feature Block 1" className="h-16" />
              <WireBlock label="Feature Block 2" className="h-16" />
              <WireBlock label="Feature Block 3" className="h-16" />
            </div>
            <WireBlock label="Footer · Links & Contact" className="h-10" />
          </>
        )}

        {t === 'listing' && (
          <>
            <WireBlock label="Header · Navigation" className="h-9" />
            <div className="grid grid-cols-12 gap-3">
              <WireBlock label="Search & Filters (TBD)" tone="warn" className="col-span-12 sm:col-span-3 h-44" />
              <div className="col-span-12 sm:col-span-9 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <WireBlock key={i} label={`Product Card ${i + 1}`} tone="accent" className="h-20" />
                ))}
              </div>
            </div>
            <WireBlock label="Pagination Controls" className="h-9" />
          </>
        )}

        {t === 'detail' && (
          <>
            <WireBlock label="Breadcrumb · Back to Catalog" className="h-8" />
            <div className="grid grid-cols-12 gap-4">
              <WireBlock label="Product Image Gallery" tone="accent" className="col-span-12 sm:col-span-6 h-48" />
              <div className="col-span-12 sm:col-span-6 space-y-2.5">
                <WireBlock label="Product Title & Price" className="h-12" />
                <WireBlock label="Description & Specs" className="h-20" />
                <WireBlock label="Add to Cart Action (Proposed)" tone="accent" className="h-11" />
              </div>
            </div>
          </>
        )}

        {t === 'auth' && (
          <div className="max-w-xs mx-auto py-4 space-y-3">
            <WireBlock label="Brand Wordmark" className="h-9" />
            <WireBlock label="Email Input Field" tone="accent" className="h-10" />
            <WireBlock label="Password Input Field" tone="accent" className="h-10" />
            <WireBlock label="Sign In Submit Button" tone="accent" className="h-11" />
            <WireBlock label="Create Account / Reset Password (Proposed)" tone="warn" className="h-9" />
          </div>
        )}

        {t === 'checkout' && (
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 sm:col-span-7 space-y-2.5">
              <WireBlock label="Customer & Billing Details" className="h-20" />
              <WireBlock label="Payment Provider Selection (Unresolved)" tone="warn" className="h-24" />
              <WireBlock label="Confirm Order Button" tone="accent" className="h-10" />
            </div>
            <WireBlock label="Order Summary & Totals" className="col-span-12 sm:col-span-5 h-56" />
          </div>
        )}

        {t === 'booking' && (
          <>
            <WireBlock label="Step Indicator: Service → Time → Confirm" tone="accent" className="h-10" />
            <div className="grid grid-cols-12 gap-3">
              <WireBlock label="Service / Location Options" className="col-span-12 sm:col-span-5 h-36" />
              <WireBlock label="Available Date & Slot Picker (Rules TBD)" tone="warn" className="col-span-12 sm:col-span-7 h-36" />
            </div>
            <WireBlock label="Contact Form & Confirm Booking" tone="accent" className="h-14" />
          </>
        )}

        {t === 'admin' && (
          <div className="grid grid-cols-12 gap-3">
            <WireBlock label="Admin Nav Rail" className="col-span-12 sm:col-span-3 h-52" />
            <div className="col-span-12 sm:col-span-9 space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <WireBlock label="Summary 1" className="h-14" />
                <WireBlock label="Summary 2" className="h-14" />
                <WireBlock label="Summary 3" className="h-14" />
              </div>
              <WireBlock label="Management Table (Exact Modules TBD)" tone="warn" className="h-32" />
            </div>
          </div>
        )}

        {!['home', 'listing', 'detail', 'auth', 'checkout', 'booking', 'admin'].includes(t) && (
          <div className="space-y-3">
            <WireBlock label="Top Header" className="h-10" />
            <WireBlock label="Primary Content Region (Proposed)" tone="accent" className="h-32" />
            <WireBlock label="Secondary Actions / Notes" className="h-14" />
          </div>
        )}
      </div>

      <div className="px-4 py-2 border-t border-dashed br-border flex flex-wrap items-center gap-4 text-[10px] br-text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border br-border bg-[var(--bg-subtle)]" /> Standard block
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[var(--brand-soft-border)] bg-[var(--brand-soft)]" /> Proposed core element
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[#FEDF89] bg-[#FFFAEB]" /> Needs clarification
        </span>
      </div>
    </div>
  );
}
