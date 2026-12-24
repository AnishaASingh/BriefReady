import { useState } from 'react';
import {
  Plus,
  GitCompareArrows,
  Calculator,
  Check,
  X,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PageHeader, PreviewBanner } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormField, Input, Textarea } from '../components/ui/FormInput';
import { EmptyState } from '../components/ui/States';

export default function ScopeChangesPage() {
  const { activePreviewProject: activeProject, addScopeChange, updateScopeChange, addToast } = useApp();
  const [newTitle, setNewTitle] = useState('');
  const [newRequest, setNewRequest] = useState('');

  if (!activeProject) {
    return <EmptyState title="No project selected" description="Select a project to track scope changes." />;
  }

  const baseline = activeProject.approvedBriefVersion || 'No approved baseline yet';
  const changes = activeProject.scopeChanges || [];

  const handleLogChange = (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newRequest.trim()) {
      addToast('Enter both a short title and the raw client change request.', 'warning');
      return;
    }
    addScopeChange(activeProject.id, {
      title: newTitle.trim(),
      clientRequest: newRequest.trim(),
      added: ['Pending freelancer classification (review required)'],
      modified: [],
      removed: [],
    });
    setNewTitle('');
    setNewRequest('');
  };

  const computeExtraCost = (sc) => {
    const hrs = Number(sc.additionalHours);
    const rate = Number(sc.hourlyRate);
    if (!sc.additionalHours || !sc.hourlyRate || Number.isNaN(hrs) || Number.isNaN(rate)) {
      return null;
    }
    return hrs * rate;
  };

  return (
    <div className="space-y-5">
      <PreviewBanner />
      <PageHeader
        projectSelector
        title="Scope Change & Version Management"
        subtitle="Compare new client requests against the latest approved brief baseline. BriefReady never invents prices or hours."
      />

      {/* Baseline comparison notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-[#EEF2FF]/75 px-4 py-3 text-xs text-indigo-950">
        <ShieldAlert className="h-4 w-4 text-[#4F46E5] shrink-0 mt-0.5" />
        <p>
          <strong>Active Comparison Baseline:</strong>{' '}
          <span className="font-mono font-semibold">{baseline}</span>. All AI-detected differences must be reviewed by the freelancer before being accepted or sent to the client.
        </p>
      </div>

      {/* Log new client request */}
      <Card>
        <CardHeader
          title="Log New Client Request"
          subtitle="Record a new client message to compare against the approved brief"
        />
        <form onSubmit={handleLogChange} className="space-y-3.5">
          <FormField label="Change Summary Title" required>
            <Input
              placeholder="e.g., Add WhatsApp reminder option"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </FormField>
          <FormField label="Original Client Change Request" required>
            <Textarea
              rows={3}
              placeholder="Paste the client's exact new request message..."
              value={newRequest}
              onChange={(e) => setNewRequest(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end">
            <Button type="submit" icon={Plus}>
              Save Change for Review
            </Button>
          </div>
        </form>
      </Card>

      {/* Scope change cards */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold br-text-primary flex items-center gap-2">
          <GitCompareArrows className="h-4 w-4 text-[#4F46E5]" />
          Tracked Scope Changes ({changes.length})
        </h3>

        {changes.length === 0 ? (
          <EmptyState
            title="No scope changes logged"
            description="Submit a new client request above to compare it against the approved baseline."
          />
        ) : (
          changes.map((sc) => {
            const extraCost = computeExtraCost(sc);
            return (
              <Card key={sc.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-[#4F46E5]">{sc.id}</span>
                      <span className="text-[11px] br-text-muted">vs {sc.baselineVersion}</span>
                      <span className="text-[11px] br-text-muted">· {sc.submittedDate}</span>
                    </div>
                    <h4 className="text-base font-semibold br-text-primary mt-1">{sc.title}</h4>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={sc.status} dot />
                    <StatusBadge label={`Client: ${sc.clientApprovalStatus}`} />
                  </div>
                </div>

                <div className="rounded-lg border br-border bg-[var(--bg-subtle)]/55 p-3 text-xs br-text-primary leading-relaxed">
                  <span className="font-semibold br-text-muted uppercase tracking-wide text-[10px] block mb-1">
                    Client Message (Source)
                  </span>
                  &ldquo;{sc.clientRequest}&rdquo;
                </div>

                {/* Added / Modified / Removed */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
                    <div className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider mb-1.5">
                      Added ({sc.added?.length || 0})
                    </div>
                    {!sc.added?.length ? (
                      <p className="text-[11px] br-text-muted">None</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 text-xs text-emerald-950">
                        {sc.added.map((a) => (
                          <li key={a}>{a}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
                    <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider mb-1.5">
                      Modified ({sc.modified?.length || 0})
                    </div>
                    {!sc.modified?.length ? (
                      <p className="text-[11px] br-text-muted">None</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 text-xs text-amber-950">
                        {sc.modified.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-lg border border-rose-200 bg-rose-50/40 p-3">
                    <div className="text-[11px] font-bold text-rose-800 uppercase tracking-wider mb-1.5">
                      Removed ({sc.removed?.length || 0})
                    </div>
                    {!sc.removed?.length ? (
                      <p className="text-[11px] br-text-muted">None</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 text-xs text-rose-950">
                        {sc.removed.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Freelancer-owned commercial estimate inputs */}
                <div className="rounded-xl border br-border p-4 bg-[var(--bg-subtle)]/35 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold br-text-primary">
                    <Calculator className="h-4 w-4 text-[#4F46E5]" />
                    Freelancer Estimate (Enter Your Own Figures — Never Auto-Invented)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <FormField label="Additional Effort (hrs)">
                      <Input
                        type="number"
                        min="0"
                        step="0.5"
                        placeholder="e.g., 0"
                        value={sc.additionalHours}
                        onChange={(e) =>
                          updateScopeChange(activeProject.id, sc.id, { additionalHours: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField label="Hourly Rate">
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="Enter rate"
                        value={sc.hourlyRate}
                        onChange={(e) =>
                          updateScopeChange(activeProject.id, sc.id, { hourlyRate: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField label="Calculated Extra Cost">
                      <div className="rounded-lg border br-border bg-[var(--bg-surface)] px-3 py-2 text-sm font-bold br-text-primary tabular-nums">
                        {extraCost !== null ? extraCost.toLocaleString() : 'Enter hours & rate'}
                      </div>
                    </FormField>
                    <FormField label="Revised Timeline">
                      <Input
                        placeholder="e.g., +1 week"
                        value={sc.revisedTimeline}
                        onChange={(e) =>
                          updateScopeChange(activeProject.id, sc.id, { revisedTimeline: e.target.value })
                        }
                      />
                    </FormField>
                  </div>
                </div>

                {/* Freelancer review actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t br-border">
                  <span className="text-[11px] br-text-muted flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Freelancer must confirm before recording as accepted.
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="danger"
                      icon={X}
                      onClick={() => {
                        updateScopeChange(activeProject.id, sc.id, {
                          status: 'Rejected',
                          clientApprovalStatus: 'Not Applicable',
                        });
                        addToast(`Marked ${sc.id} as Rejected (preview session).`, 'info');
                      }}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="success"
                      icon={Check}
                      onClick={() => {
                        updateScopeChange(activeProject.id, sc.id, {
                          status: 'Accepted',
                          clientApprovalStatus: 'Pending Client Sign-off',
                        });
                        addToast(`Accepted ${sc.id} after freelancer review (preview session).`, 'success');
                      }}
                    >
                      Accept &amp; Record Change
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Decision timeline */}
      <Card>
        <CardHeader title="Version &amp; Decision Timeline" subtitle="Chronological record for this project" />
        <div className="divide-y br-border">
          {(activeProject.timeline || []).map((t) => (
            <div key={t.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
              <div>
                <span className="font-semibold br-text-primary">{t.actor}</span>{' '}
                <span className="br-text-secondary">{t.event}</span>
              </div>
              <span className="br-text-muted tabular-nums shrink-0">{t.date}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
