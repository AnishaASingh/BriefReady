const STATUS_STYLES = {
  // Core BriefReady Requirement Classifications (consistent terminology)
  Confirmed: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Unclear: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  Missing: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  Review: 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',

  // Lifecycle & Governance States
  Approved: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Completed: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Connected: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  'Brief Approved': 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Resolved: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',

  'Needs review': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Pending Review': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Needs Clarification': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Awaiting Client Review': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Pending client decision': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Client Review': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Brief Pending': 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  'Brief Proposed': 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  'In progress': 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  'In Progress': 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  'Intake Captured': 'bg-[var(--bg-subtle)] br-text-secondary br-border',
  'Not started': 'bg-[var(--bg-subtle)] br-text-muted br-border',
  'Next Step': 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  Unavailable: 'bg-[var(--bg-subtle)] br-text-muted br-border',
  'Not Configured': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  Archived: 'bg-[var(--bg-subtle)] br-text-muted br-border',
  Open: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  Dismissed: 'bg-[var(--bg-subtle)] br-text-muted br-border',

  Rejected: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  'Changes Requested': 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  'Action Needed': 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',

  // Validation & Evidence states
  'Evidence verified': 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  'Evidence unavailable': 'bg-[var(--bg-subtle)] br-text-muted br-border',
  'Needs human review': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Reviewed by freelancer': 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  'Accepted by freelancer': 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  'Edited by freelancer': 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  'Rejected by freelancer': 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  'Working assumption': 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  Proposed: 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  'Explicitly excluded': 'bg-[#141418] text-white border-[#141418] dark:bg-slate-200 dark:text-slate-900',
  'Proposed assumption': 'bg-violet-50 text-violet-800 border-violet-300 dark:bg-violet-500/15 dark:text-violet-200 dark:border-violet-500/40',
  Draft: 'bg-[var(--bg-subtle)] br-text-secondary br-border',
  Published: 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  Submitted: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Expired: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  Revoked: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  Accepted: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Changed: 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  Deferred: 'bg-[var(--bg-subtle)] br-text-secondary br-border',
  Superseded: 'bg-[var(--bg-subtle)] br-text-muted br-border',
  'Include in brief': 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  'Keep unresolved': 'bg-[var(--bg-subtle)] br-text-secondary br-border',

  // Scope Change states & classifications
  Analyzed: 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  Reviewed: 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  Estimated: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-200 dark:border-indigo-500/30',
  'Partially approved': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Clarification requested': 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  Added: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Modified: 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  Removed: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  Clarification: 'bg-[var(--bg-subtle)] br-text-secondary br-border',
  'No scope impact': 'bg-[var(--bg-subtle)] br-text-muted br-border',
  'Accept for estimation': 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  High: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',

  // Readiness levels
  'Ready for Development': 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  'Almost Ready': 'bg-[var(--brand-soft)] text-[var(--brand-text)] border-[var(--brand-soft-border)]',
  'Not Ready': 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  Met: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Partial: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  Unmet: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  'Missing data': 'bg-[var(--bg-subtle)] br-text-muted br-border',

  // Priorities
  Critical: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA] dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  Important: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  Optional: 'bg-[var(--bg-subtle)] br-text-secondary br-border',
  Medium: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  Low: 'bg-[var(--bg-subtle)] br-text-secondary br-border',

  // AI Provenance & Trust Labels
  'AI-generated': 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-200 dark:border-indigo-500/30',
  'Source verified': 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  'Human-reviewed': 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-200 dark:border-sky-500/30',
  Unresolved: 'bg-[#FFFAEB] text-[#B54708] border-[#FEDF89] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Sample seed': 'bg-[var(--bg-subtle)] br-text-muted br-border',
};

const DOT_COLORS = {
  Confirmed: 'bg-[#12B76A]',
  Approved: 'bg-[#12B76A]',
  Completed: 'bg-[#12B76A]',
  Connected: 'bg-[#12B76A]',
  'Brief Approved': 'bg-[#12B76A]',
  Resolved: 'bg-[#12B76A]',
  Unclear: 'bg-[#F79009]',
  'Needs review': 'bg-[#F79009]',
  'Pending Review': 'bg-[#F79009]',
  'Awaiting Client Review': 'bg-[#F79009]',
  'Needs Clarification': 'bg-[#F79009]',
  Missing: 'bg-[#F04438]',
  Rejected: 'bg-[#F04438]',
  'Changes Requested': 'bg-[#F04438]',
  Critical: 'bg-[#F04438]',
  Review: 'bg-[var(--brand-primary)]',
  'Brief Proposed': 'bg-[var(--brand-primary)]',
  'In Progress': 'bg-[var(--brand-primary)]',
  'Intake Captured': 'bg-[#667085]',
  'AI-generated': 'bg-indigo-500',
  'Source verified': 'bg-[#12B76A]',
  'Human-reviewed': 'bg-sky-500',
  Unresolved: 'bg-[#F79009]',
  'Sample seed': 'bg-[#8D96A5]',
};

export function StatusBadge({ label, dot = false, dashed = false, className = '' }) {
  const style = STATUS_STYLES[label] || 'bg-[var(--bg-subtle)] br-text-secondary br-border';
  const dotColor = DOT_COLORS[label] || 'bg-[#8D96A5]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
        dashed ? 'border-dashed' : ''
      } ${style} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotColor}`} />}
      {label}
    </span>
  );
}
