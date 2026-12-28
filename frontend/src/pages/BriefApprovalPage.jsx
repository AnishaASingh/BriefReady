import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FileCheck2,
  Sparkles,
  FileDown,
  Send,
  Copy,
  Link2,
  Ban,
  Lock,
  History,
  Pencil,
  FolderKanban,
  Shield,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { briefService } from '../api/services';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, Textarea } from '../components/ui/FormInput';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';
import { SendNotificationModal } from '../components/notifications/SendNotificationModal';

const DISPLAY_STATUS = {
  draft: 'Draft',
  proposed: 'Proposed',
  approved: 'Approved',
  changes_requested: 'Changes Requested',
  superseded: 'Superseded',
  revoked: 'Revoked',
};

const DISPLAY_RECON = {
  include_in_brief: 'Include in brief',
  request_clarification: 'Needs Clarification',
  keep_unresolved: 'Keep unresolved',
  reject: 'Rejected',
};

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ListOrEmpty({ items, emptyText = 'Not specified yet' }) {
  if (!items || items.length === 0) {
    return <p className="text-xs br-text-muted italic">{emptyText}</p>;
  }
  return (
    <ul className="list-disc pl-5 space-y-1 text-xs br-text-primary">
      {items.map((item, idx) => (
        <li key={idx}>{typeof item === 'string' ? item : item.title || item.name || JSON.stringify(item)}</li>
      ))}
    </ul>
  );
}

export function BriefDocumentView({ sections, status, version, title, projectName, approverName }) {
  const s = sections || {};
  const ov = s.overview || {};
  const sc = s.scope || {};
  const resp = s.responsibilities || {};
  const tl = s.timeline || {};
  const bg = s.budget || {};
  const open = s.open_decisions_and_assumptions || {};
  const isApproved = status === 'approved';

  return (
    <Card padding="p-6 sm:p-8" className="space-y-6">
      <div className="pb-5 border-b br-border flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="br-label-eyebrow">BriefReady Project Brief · {projectName}</div>
          <h2 className="br-editorial-heading text-3xl br-text-primary mt-1">{title}</h2>
          <p className="text-xs br-text-muted mt-1">
            Version <span className="font-mono font-medium">v{version}</span>
            {approverName ? ` · Approved by ${approverName}` : ' · Shared reference document (not a legal contract)'}
          </p>
        </div>
        <StatusBadge label={DISPLAY_STATUS[status] || status} dot dashed={!isApproved} />
      </div>

      {/* A. Project Overview */}
      <section className="space-y-2">
        <h3 className="br-label-eyebrow">A. Project Overview</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg bg-[var(--bg-subtle)]/50 p-3">
            <div className="br-text-muted">Objective</div>
            <div className="font-medium br-text-primary mt-0.5">{ov.project_objective || 'Not specified yet'}</div>
          </div>
          <div className="rounded-lg bg-[var(--bg-subtle)]/50 p-3">
            <div className="br-text-muted">Project type &amp; audience</div>
            <div className="font-medium br-text-primary mt-0.5">
              {ov.project_type || 'Not specified'} · {ov.target_audience || 'Not specified'}
            </div>
          </div>
        </div>
        <div className="rounded-lg border-l-[3px] border-l-[var(--brand-primary)] bg-[var(--bg-subtle)]/40 p-3.5 text-xs br-text-secondary whitespace-pre-wrap leading-relaxed">
          {ov.project_summary}
        </div>
      </section>

      {/* B. Project Scope */}
      <section className="space-y-3 pt-4 border-t br-border">
        <h3 className="br-label-eyebrow">B. Project Scope</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#ABEFC6] bg-[#ECFDF3]/40 dark:bg-emerald-500/10 p-4 space-y-2">
            <div className="text-xs font-semibold text-[#067647] dark:text-emerald-300">
              Confirmed requirements ({sc.confirmed_requirements?.length || 0})
            </div>
            <ListOrEmpty items={sc.confirmed_requirements} emptyText="No confirmed requirements recorded." />
          </div>
          <div className="rounded-xl border br-border bg-[var(--bg-sidebar)] p-4 space-y-2">
            <div className="text-xs font-semibold br-text-primary">
              Explicitly excluded ({sc.explicitly_excluded?.length || 0})
            </div>
            <ListOrEmpty items={sc.explicitly_excluded} emptyText="No explicit exclusions recorded." />
          </div>
        </div>
        {sc.reconciled_decisions?.length > 0 && (
          <div className="rounded-xl border br-border p-4 space-y-2">
            <div className="text-xs font-semibold br-text-primary">
              Reconciled client decisions included ({sc.reconciled_decisions.length})
            </div>
            <ul className="space-y-1.5 text-xs br-text-secondary">
              {sc.reconciled_decisions.map((r, i) => (
                <li key={i}>
                  <strong className="br-text-primary">{r.question}</strong> → {r.answer}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* C. Users & Roles / D. Pages / E. Journeys */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t br-border">
        <div className="space-y-2">
          <h3 className="br-label-eyebrow">C. Users &amp; Roles</h3>
          <ListOrEmpty items={s.users_and_roles} />
        </div>
        <div className="space-y-2">
          <h3 className="br-label-eyebrow">D. Pages &amp; Functional Areas (Proposed)</h3>
          <ListOrEmpty items={s.pages_and_areas} />
        </div>
      </section>

      <section className="space-y-2 pt-4 border-t br-border">
        <h3 className="br-label-eyebrow">E. User Journeys (Proposed)</h3>
        <ListOrEmpty items={s.user_journeys} />
      </section>

      {/* F. Deliverables & G. Responsibilities */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t br-border">
        <div className="space-y-2">
          <h3 className="br-label-eyebrow">F. Deliverables</h3>
          <ListOrEmpty items={s.deliverables} />
        </div>
        <div className="space-y-2">
          <h3 className="br-label-eyebrow">G. Freelancer Responsibilities</h3>
          <ListOrEmpty items={resp.freelancer} />
        </div>
        <div className="space-y-2">
          <h3 className="br-label-eyebrow">G. Client Responsibilities</h3>
          <ListOrEmpty items={resp.client} />
        </div>
      </section>

      {/* H. Timeline & I. Budget */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t br-border text-xs">
        <div className="rounded-xl border br-border p-4 space-y-1.5">
          <h3 className="br-label-eyebrow">H. Timeline &amp; Milestones</h3>
          <div><strong>Target date:</strong> {tl.target_completion_date || 'Not specified'}</div>
          <div><strong>Start date:</strong> {tl.start_date || 'Not specified'}</div>
          {tl.pending_dependencies?.length > 0 && (
            <div className="pt-1 br-text-muted">Dependencies: {tl.pending_dependencies.join(', ')}</div>
          )}
        </div>
        <div className="rounded-xl border br-border p-4 space-y-1.5">
          <h3 className="br-label-eyebrow">I. Budget &amp; Commercial Info</h3>
          <div><strong>Agreed budget:</strong> {bg.agreed_budget || 'Not specified (never invented)'}</div>
          <div className="br-text-muted">Payment milestones: {bg.payment_milestones?.length ? bg.payment_milestones.join(', ') : 'Not specified'}</div>
        </div>
      </section>

      {/* J. Acceptance Criteria */}
      <section className="space-y-2 pt-4 border-t br-border">
        <h3 className="br-label-eyebrow">J. Acceptance Criteria</h3>
        <ListOrEmpty items={s.acceptance_criteria} emptyText="Not defined yet — confirm measurable criteria before build." />
      </section>

      {/* K. Open Decisions & Assumptions */}
      <section className="rounded-xl border border-dashed border-violet-300 bg-violet-50/35 dark:bg-violet-500/10 p-4 space-y-3">
        <h3 className="br-label-eyebrow text-violet-900 dark:text-violet-200">
          K. Open Decisions &amp; Working Assumptions (Distinct from Approved Scope)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <div className="font-semibold br-text-primary mb-1">Working assumptions</div>
            <ListOrEmpty items={open.assumptions} emptyText="None recorded." />
          </div>
          <div>
            <div className="font-semibold br-text-primary mb-1">Unresolved / missing items</div>
            <ListOrEmpty items={[...(open.unresolved_decisions || []), ...(open.missing_information || [])]} emptyText="All items resolved." />
          </div>
        </div>
      </section>
    </Card>
  );
}

export default function BriefApprovalPage({ embeddedProjectId = null, embeddedProject = null }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { projects, projectsLoading, activeProjectId, setActiveProjectId, addToast } = useApp();

  const resolvedProjectId = embeddedProjectId
    ? Number(embeddedProjectId)
    : Number(searchParams.get('projectId')) || activeProjectId || projects[0]?.id || null;

  const selectedProject =
    embeddedProject || projects.find((p) => p.id === resolvedProjectId) || null;

  const [reconciliations, setReconciliations] = useState([]);
  const [briefs, setBriefs] = useState([]);
  const [selectedBriefId, setSelectedBriefId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [subTab, setSubTab] = useState('reconciliation'); // reconciliation | document | share | audit

  const [latestShareLink, setLatestShareLink] = useState(null);
  const [expiresDays, setExpiresDays] = useState(14);
  const [publishing, setPublishing] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editObjective, setEditObjective] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadAll = useCallback(async (projectId, preferredBriefId = null) => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    try {
      const [reconList, briefList] = await Promise.all([
        briefService.getReconciliation(projectId),
        briefService.list(projectId),
      ]);
      setReconciliations(reconList || []);
      setBriefs(briefList || []);
      const targetId =
        preferredBriefId && briefList.some((b) => b.id === preferredBriefId)
          ? preferredBriefId
          : briefList[0]?.id ?? null;
      setSelectedBriefId(targetId);
      if (targetId) {
        setDetail(await briefService.getDetail(projectId, targetId));
      } else {
        setDetail(null);
      }
    } catch (err) {
      setError(err.message || 'Could not load project brief workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLatestShareLink(null);
    loadAll(resolvedProjectId);
  }, [resolvedProjectId, loadAll]);

  const handleReconcile = async (responseId, decision) => {
    try {
      const updated = await briefService.reconcile(resolvedProjectId, responseId, { decision });
      setReconciliations((prev) => prev.map((r) => (r.response_id === responseId ? updated : r)));
      addToast(`Saved reconciliation: ${decision.replace(/_/g, ' ')}.`, 'success');
    } catch (err) {
      addToast(err.message || 'Could not save reconciliation decision.', 'warning');
    }
  };

  const handleGenerate = async () => {
    if (!resolvedProjectId || generating) return;
    setGenerating(true);
    try {
      const created = await briefService.generate(resolvedProjectId, {});
      setLatestShareLink(null);
      await loadAll(resolvedProjectId, created.id);
      setSubTab('document');
      addToast(`Project brief v${created.brief_version} assembled from saved records.`, 'success');
    } catch (err) {
      addToast(err.message || 'Could not generate project brief.', 'warning');
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async (regenerate = false) => {
    if (!detail) return;
    setPublishing(true);
    try {
      const share = regenerate
        ? await briefService.regenerateLink(resolvedProjectId, detail.id, expiresDays)
        : await briefService.publish(resolvedProjectId, detail.id, expiresDays);
      setLatestShareLink({
        url: `${window.location.origin}${share.share_path}`,
        expiresAt: share.expires_at,
      });
      await loadAll(resolvedProjectId, detail.id);
      setSubTab('share');
      addToast(
        regenerate
          ? 'New brief approval link issued (old link invalidated).'
          : 'Brief published for client approval.',
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Could not publish brief.', 'warning');
    } finally {
      setPublishing(false);
    }
  };

  const handleRevoke = async () => {
    if (!detail) return;
    try {
      await briefService.revoke(resolvedProjectId, detail.id);
      setLatestShareLink(null);
      await loadAll(resolvedProjectId, detail.id);
      addToast('Approval link revoked.', 'info');
    } catch (err) {
      addToast(err.message || 'Could not revoke link.', 'warning');
    }
  };

  const handleExport = async () => {
    if (!detail) return;
    try {
      const blob = await briefService.exportHtml(resolvedProjectId, detail.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `briefready-${selectedProject.project_code}-v${detail.brief_version}.html`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Exported print-ready brief (open & Print → Save as PDF).', 'success');
    } catch (err) {
      addToast(err.message || 'Could not export brief.', 'warning');
    }
  };

  const handleSaveObjective = async () => {
    if (!detail) return;
    setSavingEdit(true);
    try {
      const nextSections = {
        ...detail.sections,
        overview: { ...detail.sections.overview, project_objective: editObjective.trim() },
      };
      const updated = await briefService.update(resolvedProjectId, detail.id, { sections: nextSections });
      setDetail(updated);
      setEditModalOpen(false);
      addToast('Brief draft updated.', 'success');
    } catch (err) {
      addToast(err.message || 'Could not update brief.', 'warning');
    } finally {
      setSavingEdit(false);
    }
  };

  if (!embeddedProjectId && projectsLoading && projects.length === 0) {
    return <LoadingState label="Loading projects..." />;
  }
  if (!selectedProject) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No project selected"
        description="Create a project first to reconcile responses and generate a project brief."
        actionLabel="Create project"
        onAction={() => navigate('/projects/new')}
      />
    );
  }

  const isLocked = detail?.status === 'approved' || detail?.status === 'superseded';

  return (
    <div className="space-y-6">
      <div className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${embeddedProjectId ? '' : 'pb-5 border-b br-border'}`}>
        <div className="space-y-1 min-w-0">
          {!embeddedProjectId && (
            <div className="br-label-eyebrow">Module 06 · Reconciliation &amp; Client Sign-Off</div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className={embeddedProjectId ? 'text-xl font-bold tracking-tight br-text-primary' : 'br-editorial-heading text-4xl br-text-primary'}>
              Project Brief &amp; Approval
            </h1>
            {detail && <StatusBadge label={DISPLAY_STATUS[detail.status] || detail.status} dot />}
            {detail && <StatusBadge label={`v${detail.brief_version}`} />}
          </div>
          <p className="text-xs br-text-muted">
            {selectedProject.project_name} · Reconcile client responses first, then assemble and approve an exact brief version.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!embeddedProjectId && projects.length > 0 && (
            <select
              aria-label="Select project"
              value={resolvedProjectId || ''}
              onChange={(e) => setActiveProjectId(Number(e.target.value))}
              className="rounded-lg border br-border bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium br-text-primary max-w-[230px]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_code} · {p.project_name}
                </option>
              ))}
            </select>
          )}
          {briefs.length > 0 && (
            <select
              aria-label="Brief version"
              value={selectedBriefId || ''}
              onChange={async (e) => {
                const id = Number(e.target.value);
                setSelectedBriefId(id);
                setLatestShareLink(null);
                setDetail(await briefService.getDetail(resolvedProjectId, id));
              }}
              className="rounded-lg border br-border bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-medium br-text-primary"
            >
              {briefs.map((b) => (
                <option key={b.id} value={b.id}>
                  v{b.brief_version} · {DISPLAY_STATUS[b.status] || b.status}
                </option>
              ))}
            </select>
          )}
          <Button icon={Sparkles} disabled={generating} onClick={handleGenerate}>
            {generating ? 'Generating...' : detail ? 'Generate new version' : 'Generate brief'}
          </Button>
        </div>
      </div>

      {error && (
        <ErrorState title="Could not load brief workspace" message={error} onRetry={() => loadAll(resolvedProjectId)} />
      )}

      {/* Sub-tabs */}
      <div className="border-b br-border flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1">
          {[
            { id: 'reconciliation', label: `Reconciliation (${reconciliations.length})` },
            { id: 'document', label: 'Brief Document' },
            { id: 'share', label: 'Share & Approval' },
            { id: 'audit', label: `Audit (${detail?.audit_events?.length || 0})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2.5 text-[12.5px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                subTab === t.id
                  ? 'border-[var(--brand-primary)] br-text-primary'
                  : 'border-transparent br-text-muted hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {detail && (
          <div className="flex items-center gap-2">
            {!isLocked && (
              <Button
                size="sm"
                variant="secondary"
                icon={Pencil}
                onClick={() => {
                  setEditObjective(detail.sections?.overview?.project_objective || '');
                  setEditModalOpen(true);
                }}
              >
                Edit overview
              </Button>
            )}
            <Button size="sm" variant="secondary" icon={FileDown} onClick={handleExport}>
              Export HTML/PDF
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading brief and reconciliation records..." />
      ) : (
        <>
          {/* === TAB 1: CLIENT RESPONSE RECONCILIATION === */}
          {subTab === 'reconciliation' && (
            <Card className="space-y-4">
              <CardHeader
                title="Client response reconciliation"
                subtitle="Client responses are preserved separately and never become confirmed scope without your reconciliation decision."
              />
              {reconciliations.length === 0 ? (
                <EmptyState
                  title="No client responses yet"
                  description="Once a client saves or submits responses in Client Decision Inbox, they will appear here for reconciliation before generating the final brief."
                />
              ) : (
                <div className="divide-y br-border">
                  {reconciliations.map((item) => (
                    <div key={item.response_id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-mono br-text-muted">Review v{item.review_version}</span>
                            <StatusBadge label={item.response_type === 'accepted' ? 'Accepted' : item.response_type === 'changed' ? 'Changed' : 'Deferred'} dot />
                            {item.reconciliation_decision && (
                              <StatusBadge label={DISPLAY_RECON[item.reconciliation_decision] || item.reconciliation_decision} />
                            )}
                          </div>
                          <h4 className="text-sm font-semibold br-text-primary mt-1">{item.question}</h4>
                        </div>
                      </div>
                      <div className="text-xs br-text-secondary space-y-0.5">
                        {item.selected_option && <div><strong>Client selected:</strong> {item.selected_option}</div>}
                        {item.custom_response && <div><strong>Custom response:</strong> {item.custom_response}</div>}
                        {item.client_comment && <div className="italic br-text-muted">Comment: &ldquo;{item.client_comment}&rdquo;</div>}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {item.response_type !== 'deferred' && (
                          <Button
                            size="sm"
                            variant={item.reconciliation_decision === 'include_in_brief' ? 'success' : 'secondary'}
                            onClick={() => handleReconcile(item.response_id, 'include_in_brief')}
                          >
                            Include in brief
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={item.reconciliation_decision === 'request_clarification' ? 'subtle' : 'ghost'}
                          onClick={() => handleReconcile(item.response_id, 'request_clarification')}
                        >
                          Request clarification
                        </Button>
                        <Button
                          size="sm"
                          variant={item.reconciliation_decision === 'keep_unresolved' ? 'subtle' : 'ghost'}
                          onClick={() => handleReconcile(item.response_id, 'keep_unresolved')}
                        >
                          Keep unresolved
                        </Button>
                        <Button
                          size="sm"
                          variant={item.reconciliation_decision === 'reject' ? 'danger' : 'ghost'}
                          onClick={() => handleReconcile(item.response_id, 'reject')}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* === TAB 2: BRIEF DOCUMENT === */}
          {subTab === 'document' && (
            !detail ? (
              <EmptyState
                icon={FileCheck2}
                title="No project brief generated yet"
                description="Generate version 1 to assemble sections A–K strictly from your saved project, analysis, blueprint, scope items, and reconciled client responses."
                actionLabel="Generate brief"
                onAction={handleGenerate}
              />
            ) : (
              <div className="space-y-4">
                {detail.status === 'approved' && (
                  <div className="rounded-xl border border-[#ABEFC6] bg-[#ECFDF3] px-4 py-3 text-xs text-[#067647] flex items-center gap-2">
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>
                      <strong>Approved Baseline (v{detail.brief_version}):</strong> Locked and immutable. Approved by <strong>{detail.approver_name}</strong> on {formatDateTime(detail.approved_at)}.
                    </span>
                  </div>
                )}
                {detail.status === 'changes_requested' && detail.change_request_comment && (
                  <div className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-xs text-[#B42318]">
                    <strong>Client requested changes:</strong> {detail.change_request_comment}
                  </div>
                )}
                <BriefDocumentView
                  sections={detail.sections}
                  status={detail.status}
                  version={detail.brief_version}
                  title={detail.title}
                  projectName={selectedProject.project_name}
                  approverName={detail.approver_name}
                />
              </div>
            )
          )}

          {/* === TAB 3: SHARE & APPROVAL === */}
          {subTab === 'share' && (
            !detail ? (
              <EmptyState title="Generate a brief first" description="Create a brief version before publishing an approval link." />
            ) : (
              <Card className="space-y-5 max-w-2xl">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-lg bg-[var(--brand-soft)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
                    <Shield className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold br-text-primary">Client brief approval link</h3>
                    <p className="text-xs br-text-muted mt-0.5">
                      Approving applies strictly to version <strong>v{detail.brief_version}</strong>. Only SHA-256 token hashes are stored.
                    </p>
                  </div>
                </div>

                {latestShareLink && (
                  <div className="space-y-2">
                    <div className="br-label-eyebrow">Active approval URL (copy now)</div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        readOnly
                        value={latestShareLink.url}
                        className="flex-1 rounded-lg border br-border bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono br-text-primary"
                      />
                      <Button
                        size="sm"
                        icon={Copy}
                        onClick={() => {
                          navigator.clipboard?.writeText(latestShareLink.url).catch(() => {});
                          addToast('Approval link copied.', 'success');
                        }}
                      >
                        Copy
                      </Button>
                      <Button size="sm" variant="secondary" icon={Send} onClick={() => setNotifyOpen(true)}>
                        Notify client
                      </Button>
                    </div>
                  </div>
                )}

                {!isLocked && (
                  <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t br-border">
                    <select
                      aria-label="Expiry days"
                      value={expiresDays}
                      onChange={(e) => setExpiresDays(Number(e.target.value))}
                      className="rounded border br-border bg-[var(--bg-surface)] px-2 py-1.5 text-xs"
                    >
                      {[7, 14, 30, 60].map((d) => (
                        <option key={d} value={d}>{d} days</option>
                      ))}
                    </select>
                    {detail.status === 'draft' || detail.status === 'revoked' || detail.status === 'changes_requested' ? (
                      <Button icon={Send} disabled={publishing} onClick={() => handlePublish(false)}>
                        Publish for approval
                      </Button>
                    ) : (
                      <>
                        <Button variant="secondary" icon={Link2} disabled={publishing} onClick={() => handlePublish(true)}>
                          Regenerate link
                        </Button>
                        <Button variant="danger" icon={Ban} onClick={() => setRevokeOpen(true)}>
                          Revoke link
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </Card>
            )
          )}

          {/* === TAB 4: AUDIT === */}
          {subTab === 'audit' && (
            <Card>
              <CardHeader title="Brief audit history" subtitle="Every version, edit, publish, and client approval event" />
              {!detail?.audit_events?.length ? (
                <p className="text-xs br-text-muted py-6 text-center">No audit events recorded yet.</p>
              ) : (
                <div className="divide-y br-border">
                  {detail.audit_events.map((a) => (
                    <div key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <History className="h-3.5 w-3.5 br-text-muted" />
                        <span className="font-medium br-text-primary capitalize">{a.action.replace('_', ' ')}</span>
                        <span className="br-text-muted capitalize">({a.actor_type})</span>
                      </div>
                      <span className="text-[11px] br-text-muted tabular-nums">{formatDateTime(a.created_at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </>
      )}

      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit project objective"
        subtitle="Only draft or proposed brief versions can be edited."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveObjective} disabled={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save draft'}
            </Button>
          </>
        }
      >
        <FormField label="Project objective">
          <Textarea rows={4} value={editObjective} onChange={(e) => setEditObjective(e.target.value)} />
        </FormField>
      </Modal>

      <ConfirmDialog
        open={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        onConfirm={handleRevoke}
        title="Revoke approval link?"
        message="The client will immediately lose access to this approval link."
        confirmLabel="Revoke"
        variant="danger"
      />

      <SendNotificationModal
        open={notifyOpen}
        onClose={() => setNotifyOpen(false)}
        projectId={resolvedProjectId}
        projectName={selectedProject?.project_name}
        eventType="brief_approval"
        actionUrl={latestShareLink?.url || ''}
        defaultEmail={selectedProject?.client?.client_email || ''}
        defaultPhone={selectedProject?.client?.client_phone || ''}
        relatedEntityType="project_brief"
        relatedEntityId={detail?.id || null}
      />
    </div>
  );
}
