import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  GitCompareArrows,
  Plus,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Calculator,
  Send,
  Copy,
  Link2,
  Ban,
  History,
  Lock,
  Pencil,
  FolderKanban,
  ArrowRight,
  Shield,
  Layers,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { scopeChangeService } from '../api/services';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, Input, Textarea, Select } from '../components/ui/FormInput';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';
import { SendNotificationModal } from '../components/notifications/SendNotificationModal';

const STATUS_LABELS = {
  draft: 'Draft',
  analyzed: 'Analyzed',
  reviewed: 'Reviewed',
  estimated: 'Estimated',
  published: 'Published',
  approved: 'Approved',
  partially_approved: 'Partially approved',
  rejected: 'Rejected',
  clarification_requested: 'Clarification requested',
  revoked: 'Revoked',
  expired: 'Expired',
};

const CLASS_LABELS = {
  added: 'Added',
  modified: 'Modified',
  removed: 'Removed',
  clarification: 'Clarification',
  unclear: 'Unclear',
};

const DECISION_LABELS = {
  pending: 'Pending Review',
  accepted_for_estimation: 'Accept for estimation',
  rejected: 'Rejected',
  needs_clarification: 'Needs Clarification',
  no_scope_impact: 'No scope impact',
};

const CLIENT_ITEM_LABELS = {
  pending: 'Pending client decision',
  approved: 'Approved',
  rejected: 'Rejected',
  clarification_requested: 'Clarification requested',
};

const IMPACT_AREA_LABELS = {
  functionality: 'Functionality',
  screens: 'Screens & UI',
  roles_permissions: 'Roles & Permissions',
  backend_database: 'Backend & Database',
  integrations: 'Integrations',
  security: 'Security',
  testing: 'Testing',
  deployment: 'Deployment',
  deliverables: 'Deliverables',
  dependencies: 'Dependencies',
  risks: 'Project Risks',
};

const SEVERITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

const ESTIMATE_TYPES = [
  { value: 'time_only', label: 'Time only (hours × rate)' },
  { value: 'fixed_cost', label: 'Fixed cost' },
  { value: 'time_and_cost', label: 'Time + fixed cost' },
  { value: 'no_additional_charge', label: 'No additional charge' },
];

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'];

const FINALIZED_STATUSES = new Set(['approved', 'partially_approved', 'rejected']);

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

function formatMoney(amount, currency) {
  if (amount === null || amount === undefined || amount === '') return 'Not specified';
  const num = Number(amount);
  if (Number.isNaN(num)) return 'Not specified';
  return `${currency ? `${currency} ` : ''}${num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ScopeChangePage({ embeddedProjectId = null, embeddedProject = null }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { projects, activeProjectId, setActiveProjectId } = useApp();

  const resolvedProjectId =
    embeddedProjectId ??
    (searchParams.get('projectId') ? Number(searchParams.get('projectId')) : null) ??
    (searchParams.get('project') ? Number(searchParams.get('project')) : null) ??
    activeProjectId ??
    projects[0]?.id ??
    null;

  const projectObj =
    embeddedProject || projects.find((p) => Number(p.id) === Number(resolvedProjectId)) || null;

  const [summaries, setSummaries] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [subTab, setSubTab] = useState('changes'); // changes | impact | estimate | share | audit
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Intake modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    original_request: '',
    linked_review_response_id: '',
  });
  const [createError, setCreateError] = useState('');

  // Item review modal
  const [editItem, setEditItem] = useState(null);
  const [itemForm, setItemForm] = useState({});
  const [reviewNote, setReviewNote] = useState('');

  // Estimate form
  const [estForm, setEstForm] = useState({
    estimate_type: 'time_only',
    currency: 'USD',
    additional_hours: '',
    hourly_rate: '',
    fixed_cost: '',
    additional_days: '',
    assumptions_note: '',
  });

  // Publish & revoke
  const [expiresDays, setExpiresDays] = useState(14);
  const [freshShareUrl, setFreshShareUrl] = useState('');
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);

  const loadList = useCallback(async (preferredId = null) => {
    if (!resolvedProjectId) return;
    setLoading(true);
    setError('');
    try {
      const rows = await scopeChangeService.list(resolvedProjectId);
      setSummaries(rows || []);
      const targetId =
        preferredId ??
        (rows?.some((r) => r.id === selectedId) ? selectedId : rows?.[0]?.id ?? null);
      setSelectedId(targetId);
      if (!targetId) setDetail(null);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not load scope changes.');
    } finally {
      setLoading(false);
    }
  }, [resolvedProjectId, selectedId]);

  const loadDetail = useCallback(async (changeId) => {
    if (!resolvedProjectId || !changeId) return;
    setDetailLoading(true);
    setError('');
    try {
      const data = await scopeChangeService.getDetail(resolvedProjectId, changeId);
      setDetail(data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not load change request.');
    } finally {
      setDetailLoading(false);
    }
  }, [resolvedProjectId]);

  useEffect(() => {
    if (!embeddedProjectId && resolvedProjectId) {
      setActiveProjectId(resolvedProjectId);
    }
    setFreshShareUrl('');
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedProjectId]);

  useEffect(() => {
    if (selectedId) {
      setFreshShareUrl('');
      loadDetail(selectedId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, resolvedProjectId]);

  useEffect(() => {
    if (!detail) return;
    const est = detail.estimate;
    setEstForm({
      estimate_type: est?.estimate_type || 'time_only',
      currency: est?.currency || projectObj?.currency || 'USD',
      additional_hours: est?.additional_hours ?? '',
      hourly_rate: est?.hourly_rate ?? '',
      fixed_cost: est?.fixed_cost ?? '',
      additional_days: est?.additional_days ?? '',
      assumptions_note: est?.assumptions_note || '',
    });
  }, [detail, projectObj?.currency]);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice((prev) => (prev === msg ? '' : prev)), 4000);
  };

  // Transparent live estimate preview (mirrors backend Decimal logic; never invents rates)
  const liveEstimate = useMemo(() => {
    if (estForm.estimate_type === 'no_additional_charge') {
      return { labour: 0, total: 0 };
    }
    const hrs = estForm.additional_hours === '' ? null : Number(estForm.additional_hours);
    const rate = estForm.hourly_rate === '' ? null : Number(estForm.hourly_rate);
    const fixed = estForm.fixed_cost === '' ? null : Number(estForm.fixed_cost);
    const labour =
      hrs !== null && rate !== null && !Number.isNaN(hrs) && !Number.isNaN(rate)
        ? hrs * rate
        : null;
    let total = null;
    if (estForm.estimate_type === 'fixed_cost') {
      total = fixed !== null && !Number.isNaN(fixed) ? fixed : null;
    } else if (estForm.estimate_type === 'time_and_cost') {
      total = (labour ?? 0) + (fixed !== null && !Number.isNaN(fixed) ? fixed : 0);
    } else if (estForm.estimate_type === 'time_only') {
      total = labour;
    }
    return { labour, total };
  }, [estForm]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError('');
    if (createForm.title.trim().length < 2) {
      setCreateError('Enter a short title (at least 2 characters).');
      return;
    }
    if (createForm.original_request.trim().length < 10) {
      setCreateError('Paste the client request verbatim (at least 10 characters).');
      return;
    }
    setBusy(true);
    try {
      const created = await scopeChangeService.create(resolvedProjectId, {
        title: createForm.title.trim(),
        original_request: createForm.original_request.trim(),
        linked_review_response_id: createForm.linked_review_response_id
          ? Number(createForm.linked_review_response_id)
          : null,
      });
      setCreateOpen(false);
      setCreateForm({ title: '', original_request: '', linked_review_response_id: '' });
      setDetail(created);
      setSubTab('changes');
      await loadList(created.id);
      flash(`Scope change ${created.change_code} saved verbatim.`);
    } catch (err) {
      setCreateError(err.response?.data?.detail || err.message || 'Could not create change request.');
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyze = async () => {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      const updated = await scopeChangeService.analyze(resolvedProjectId, detail.id);
      setDetail(updated);
      await loadList(updated.id);
      flash('Change detection and impact links updated.');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Change detection failed.');
    } finally {
      setBusy(false);
    }
  };

  const openEditItem = (item) => {
    setEditItem(item);
    setItemForm({
      requested_requirement: item.requested_requirement || '',
      final_classification: item.final_classification || 'unclear',
      explanation: item.explanation || '',
      freelancer_decision: item.freelancer_decision || 'pending',
      freelancer_note: item.freelancer_note || '',
      group_label: item.group_label || '',
    });
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!detail || !editItem) return;
    setBusy(true);
    setError('');
    try {
      const updated = await scopeChangeService.updateItem(resolvedProjectId, detail.id, editItem.id, {
        requested_requirement: itemForm.requested_requirement.trim(),
        final_classification: itemForm.final_classification,
        explanation: itemForm.explanation.trim(),
        freelancer_decision: itemForm.freelancer_decision,
        freelancer_note: itemForm.freelancer_note.trim() || null,
        group_label: itemForm.group_label.trim() || null,
      });
      setDetail(updated);
      setEditItem(null);
      flash('Item review saved. Original detection preserved.');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not update item.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteReview = async () => {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      const updated = await scopeChangeService.completeReview(
        resolvedProjectId,
        detail.id,
        reviewNote.trim() || null
      );
      setDetail(updated);
      setReviewNote('');
      await loadList(updated.id);
      flash('Freelancer review marked complete.');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not mark review complete.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEstimate = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      const updated = await scopeChangeService.saveEstimate(resolvedProjectId, detail.id, {
        estimate_type: estForm.estimate_type,
        currency: estForm.estimate_type === 'no_additional_charge' ? null : estForm.currency || null,
        additional_hours:
          estForm.estimate_type === 'no_additional_charge' || estForm.additional_hours === ''
            ? null
            : estForm.additional_hours,
        hourly_rate:
          estForm.estimate_type === 'no_additional_charge' || estForm.hourly_rate === ''
            ? null
            : estForm.hourly_rate,
        fixed_cost:
          estForm.estimate_type === 'no_additional_charge' || estForm.fixed_cost === ''
            ? null
            : estForm.fixed_cost,
        additional_days: estForm.additional_days === '' ? null : Number(estForm.additional_days),
        assumptions_note: estForm.assumptions_note.trim() || null,
      });
      setDetail(updated);
      await loadList(updated.id);
      flash('Estimate saved as proposal.');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not save estimate.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      const share = await scopeChangeService.publish(resolvedProjectId, detail.id, Number(expiresDays) || 14);
      const url = `${window.location.origin}${share.share_path}`;
      setFreshShareUrl(url);
      await loadDetail(detail.id);
      await loadList(detail.id);
      flash('Client change-review link generated. Copy it now — it is stored only as a hash.');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not publish link.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      const updated = await scopeChangeService.revoke(resolvedProjectId, detail.id);
      setDetail(updated);
      setFreshShareUrl('');
      setRevokeOpen(false);
      await loadList(updated.id);
      flash('Client review link revoked.');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not revoke link.');
    } finally {
      setBusy(false);
    }
  };

  const copyShareUrl = async () => {
    if (!freshShareUrl) return;
    try {
      await navigator.clipboard.writeText(freshShareUrl);
      flash('Review link copied to clipboard.');
    } catch {
      flash('Select and copy the URL manually.');
    }
  };

  if (!embeddedProjectId && projects.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No projects yet"
        description="Create a project and approve a brief baseline before managing scope changes."
        actionLabel="Create project"
        onAction={() => navigate('/projects/new')}
      />
    );
  }

  const isFinalized = detail ? FINALIZED_STATUSES.has(detail.status) : false;

  const subTabs = [
    { id: 'changes', label: 'Changes & Review', count: detail?.items?.length || 0 },
    { id: 'impact', label: 'Impact Analysis', count: detail?.impacts?.length || 0 },
    { id: 'estimate', label: 'Estimate', count: null },
    { id: 'share', label: 'Client Approval Link', count: null },
    { id: 'audit', label: 'Audit History', count: detail?.audit_events?.length || 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Header (only when standalone route) */}
      {!embeddedProjectId && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b br-border">
          <div className="space-y-1">
            <div className="br-label-eyebrow">Module 07 · Scope Change Management</div>
            <h1 className="br-editorial-heading text-4xl br-text-primary leading-tight">
              Scope Changes
            </h1>
            <p className="text-xs br-text-secondary max-w-2xl">
              Compare new client requests against the latest approved brief baseline, review detected changes, record manual cost and timeline proposals, and capture traceable client approval.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Select
              value={resolvedProjectId || ''}
              onChange={(e) => setActiveProjectId(Number(e.target.value))}
              className="w-56"
              aria-label="Select project"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_name} ({p.project_code})
                </option>
              ))}
            </Select>
            <Button icon={Plus} onClick={() => { setCreateError(''); setCreateOpen(true); }}>
              New change request
            </Button>
          </div>
        </div>
      )}

      {/* Embedded header bar */}
      {embeddedProjectId && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="br-label-eyebrow">Module 07 · Baseline Comparison &amp; Approvals</div>
            <p className="text-xs br-text-secondary mt-0.5">
              Every change request is compared against the latest approved brief and never alters the approved baseline without client approval.
            </p>
          </div>
          <Button icon={Plus} size="sm" onClick={() => { setCreateError(''); setCreateOpen(true); }}>
            New change request
          </Button>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-[#ABEFC6] bg-[#ECFDF3] px-4 py-2.5 text-xs text-[#067647] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-2.5 text-xs text-[#B42318] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading scope change requests..." />
      ) : summaries.length === 0 ? (
        <EmptyState
          icon={GitCompareArrows}
          title="No scope change requests yet"
          description="Record a new client message to compare it against the latest approved project brief. Original requests are preserved verbatim."
          actionLabel="Log client change request"
          onAction={() => { setCreateError(''); setCreateOpen(true); }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left selector list */}
          <aside className="lg:col-span-4 space-y-2">
            <div className="br-label-eyebrow px-1">Change requests ({summaries.length})</div>
            <div className="space-y-2">
              {summaries.map((row) => {
                const active = row.id === selectedId;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => { setSelectedId(row.id); setSubTab('changes'); }}
                    className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--brand-primary)] bg-[var(--bg-surface)] shadow-xs'
                        : 'br-border bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-mono br-text-muted">{row.change_code}</span>
                      <StatusBadge label={STATUS_LABELS[row.status] || row.status} dot />
                    </div>
                    <div className="text-[13px] font-semibold br-text-primary mt-1.5 leading-snug">
                      {row.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] br-text-muted mt-2">
                      <span>
                        Baseline: {row.baseline_brief_version ? `v${row.baseline_brief_version}` : 'None approved'}
                      </span>
                      <span>{row.item_count} item{row.item_count === 1 ? '' : 's'}</span>
                      {row.total_estimate !== null && row.total_estimate !== undefined && (
                        <span className="font-mono">{formatMoney(row.total_estimate, row.currency)}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right detail workspace */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {detailLoading || !detail ? (
              <LoadingState label="Opening change request..." />
            ) : (
              <>
                {/* Top summary card */}
                <Card className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono br-text-muted">{detail.change_code}</span>
                        <StatusBadge label={STATUS_LABELS[detail.status] || detail.status} dot />
                        {detail.baseline_brief_version ? (
                          <span className="text-[11px] font-mono br-text-secondary bg-[var(--bg-subtle)] border br-border px-2 py-0.5 rounded-full">
                            Baseline brief v{detail.baseline_brief_version}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#B54708] bg-[#FFFAEB] border border-[#FEDF89] px-2 py-0.5 rounded-full">
                            No approved brief baseline yet
                          </span>
                        )}
                      </div>
                      <h2 className="br-editorial-heading text-3xl br-text-primary leading-tight">
                        {detail.title}
                      </h2>
                    </div>
                    {!isFinalized && (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={Sparkles}
                        disabled={busy}
                        onClick={handleAnalyze}
                      >
                        {detail.items.length ? 'Re-run detection' : 'Detect changes'}
                      </Button>
                    )}
                  </div>

                  {/* Immutable original client request */}
                  <div className="rounded-lg border br-border overflow-hidden">
                    <div className="px-3.5 py-2 bg-[var(--bg-subtle)]/60 border-b br-border flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold br-text-primary">Original client request</span>
                      <span className="inline-flex items-center gap-1 br-text-muted">
                        <Lock className="h-3 w-3" /> Preserved verbatim
                      </span>
                    </div>
                    <p className="px-4 py-3 text-[13px] br-text-primary whitespace-pre-wrap leading-relaxed border-l-[3px] border-l-[var(--brand-primary)]">
                      {detail.original_request}
                    </p>
                  </div>

                  {/* Resulting brief version banner if approved */}
                  {detail.resulting_brief_id && (
                    <div className="rounded-lg border border-[#ABEFC6] bg-[#ECFDF3]/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#067647]">
                      <span>
                        Client approved changes recorded into a new approved Project Brief version (original v{detail.baseline_brief_version} preserved as superseded).
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        iconRight={ArrowRight}
                        onClick={() => navigate(`/projects/${resolvedProjectId}?tab=brief`)}
                      >
                        Open Project Brief
                      </Button>
                    </div>
                  )}

                  {detail.client_decision_note && (
                    <div className="rounded-lg border br-border bg-[var(--bg-subtle)]/50 px-3.5 py-2.5 text-xs br-text-secondary">
                      <strong className="br-text-primary">Client note:</strong> {detail.client_decision_note}
                      {detail.client_approver_name && (
                        <span className="br-text-muted"> — {detail.client_approver_name}</span>
                      )}
                    </div>
                  )}
                </Card>

                {/* Sub-tabs */}
                <nav className="flex items-center gap-1 border-b br-border overflow-x-auto -mb-1">
                  {subTabs.map((t) => {
                    const active = subTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSubTab(t.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-[var(--brand-primary)] br-text-primary'
                            : 'border-transparent br-text-secondary hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span>{t.label}</span>
                        {t.count !== null && (
                          <span className="font-mono text-[11px] br-text-muted">{t.count}</span>
                        )}
                      </button>
                    );
                  })}
                </nav>

                {/* === SUB-TAB 1: CHANGES & REVIEW === */}
                {subTab === 'changes' && (
                  <div className="space-y-4">
                    {detail.items.length === 0 ? (
                      <Card className="text-center py-8 space-y-3">
                        <p className="text-xs br-text-secondary max-w-md mx-auto">
                          No change items detected yet. Run deterministic change detection to split clauses and compare against the approved brief baseline.
                        </p>
                        <Button icon={Sparkles} size="sm" disabled={busy} onClick={handleAnalyze}>
                          Detect changes
                        </Button>
                      </Card>
                    ) : (
                      <>
                        {detail.items.map((item) => {
                          const overridden = item.detected_classification !== item.final_classification;
                          return (
                            <Card key={item.id} className="space-y-3">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <StatusBadge
                                    label={CLASS_LABELS[item.final_classification] || item.final_classification}
                                    dot
                                  />
                                  <StatusBadge
                                    label={DECISION_LABELS[item.freelancer_decision] || item.freelancer_decision}
                                  />
                                  {item.client_item_decision !== 'pending' && (
                                    <StatusBadge
                                      label={`Client: ${CLIENT_ITEM_LABELS[item.client_item_decision] || item.client_item_decision}`}
                                    />
                                  )}
                                  {item.group_label && (
                                    <span className="inline-flex items-center gap-1 text-[11px] br-text-muted bg-[var(--bg-subtle)] border br-border px-2 py-0.5 rounded-full">
                                      <Layers className="h-3 w-3" /> {item.group_label}
                                    </span>
                                  )}
                                </div>
                                {!isFinalized && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    icon={Pencil}
                                    onClick={() => openEditItem(item)}
                                  >
                                    Review
                                  </Button>
                                )}
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                <div className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3 space-y-1">
                                  <div className="br-label-eyebrow">Approved baseline</div>
                                  <p className="br-text-secondary leading-relaxed">
                                    {item.original_requirement || 'Not in approved baseline.'}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-[var(--bg-surface)] border br-border p-3 space-y-1">
                                  <div className="br-label-eyebrow">Requested change</div>
                                  <p className="br-text-primary leading-relaxed font-medium">
                                    {item.requested_requirement}
                                  </p>
                                </div>
                              </div>

                              <p className="text-xs br-text-secondary leading-relaxed">
                                {item.explanation}
                              </p>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t br-border text-[11px] br-text-muted">
                                <span>
                                  Original detection:{' '}
                                  <strong className="br-text-secondary">
                                    {CLASS_LABELS[item.detected_classification] || item.detected_classification}
                                  </strong>
                                  {overridden && ' (corrected by freelancer)'}
                                </span>
                                {item.confidence_note && <span>{item.confidence_note}</span>}
                              </div>
                              {item.freelancer_note && (
                                <div className="text-[11px] br-text-secondary bg-[var(--bg-subtle)]/40 rounded-lg px-3 py-2 border br-border">
                                  <strong>Freelancer note (private):</strong> {item.freelancer_note}
                                </div>
                              )}
                            </Card>
                          );
                        })}

                        {!isFinalized && detail.status !== 'published' && (
                          <Card className="space-y-3">
                            <CardHeader
                              title="Complete freelancer review"
                              subtitle="AI/heuristic detections never become approved scope automatically."
                            />
                            <Textarea
                              rows={2}
                              value={reviewNote}
                              onChange={(e) => setReviewNote(e.target.value)}
                              placeholder="Optional internal review summary..."
                            />
                            <div className="flex justify-end">
                              <Button
                                size="sm"
                                icon={CheckCircle2}
                                disabled={busy}
                                onClick={handleCompleteReview}
                              >
                                Mark review complete
                              </Button>
                            </div>
                          </Card>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* === SUB-TAB 2: IMPACT ANALYSIS === */}
                {subTab === 'impact' && (
                  <Card className="space-y-4">
                    <CardHeader
                      title="Linked impact analysis"
                      subtitle="Derived from baseline requirements, proposed screens, and tracked project risks."
                    />
                    {detail.impacts.length === 0 ? (
                      <p className="text-xs br-text-muted py-4">
                        No functional impacts recorded. Clarifications and unclear items do not generate speculative impacts until reviewed.
                      </p>
                    ) : (
                      <div className="divide-y br-border">
                        {detail.impacts.map((im) => (
                          <div key={im.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold br-text-primary">
                                  {IMPACT_AREA_LABELS[im.area] || im.area}
                                </span>
                                {im.linked_entity && (
                                  <span className="text-[11px] font-mono br-text-muted bg-[var(--bg-subtle)] px-2 py-0.5 rounded-full">
                                    {im.linked_entity}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs br-text-secondary leading-relaxed">{im.explanation}</p>
                            </div>
                            <StatusBadge label={SEVERITY_LABELS[im.severity] || im.severity} dot />
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                )}

                {/* === SUB-TAB 3: MANUAL ESTIMATE === */}
                {subTab === 'estimate' && (
                  <Card className="space-y-5">
                    <CardHeader
                      title="Cost & timeline proposal"
                      subtitle="BriefReady never invents rates, hours, or currencies. Enter your own commercial estimate below."
                    />
                    <form onSubmit={handleSaveEstimate} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField label="Estimate model" required>
                          <Select
                            value={estForm.estimate_type}
                            disabled={isFinalized}
                            onChange={(e) => setEstForm((f) => ({ ...f, estimate_type: e.target.value }))}
                          >
                            {ESTIMATE_TYPES.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </Select>
                        </FormField>
                        {estForm.estimate_type !== 'no_additional_charge' && (
                          <FormField label="Currency">
                            <Select
                              value={estForm.currency}
                              disabled={isFinalized}
                              onChange={(e) => setEstForm((f) => ({ ...f, currency: e.target.value }))}
                            >
                              {CURRENCIES.map((c) => (
                                <option key={c} value={c}>{c}</option>
                              ))}
                            </Select>
                          </FormField>
                        )}
                      </div>

                      {estForm.estimate_type !== 'no_additional_charge' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          {(estForm.estimate_type === 'time_only' || estForm.estimate_type === 'time_and_cost') && (
                            <>
                              <FormField label="Additional hours">
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.25"
                                  disabled={isFinalized}
                                  value={estForm.additional_hours}
                                  onChange={(e) => setEstForm((f) => ({ ...f, additional_hours: e.target.value }))}
                                  placeholder="e.g., 12"
                                />
                              </FormField>
                              <FormField label="Hourly rate">
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  disabled={isFinalized}
                                  value={estForm.hourly_rate}
                                  onChange={(e) => setEstForm((f) => ({ ...f, hourly_rate: e.target.value }))}
                                  placeholder="Enter your rate"
                                />
                              </FormField>
                            </>
                          )}
                          {(estForm.estimate_type === 'fixed_cost' || estForm.estimate_type === 'time_and_cost') && (
                            <FormField label="Fixed cost">
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                disabled={isFinalized}
                                value={estForm.fixed_cost}
                                onChange={(e) => setEstForm((f) => ({ ...f, fixed_cost: e.target.value }))}
                                placeholder="e.g., 500"
                              />
                            </FormField>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField label="Additional timeline (days)">
                          <Input
                            type="number"
                            min="0"
                            max="365"
                            disabled={isFinalized}
                            value={estForm.additional_days}
                            onChange={(e) => setEstForm((f) => ({ ...f, additional_days: e.target.value }))}
                            placeholder="e.g., 5"
                          />
                        </FormField>
                      </div>

                      <FormField label="Explanation & assumptions">
                        <Textarea
                          rows={3}
                          disabled={isFinalized}
                          value={estForm.assumptions_note}
                          onChange={(e) => setEstForm((f) => ({ ...f, assumptions_note: e.target.value }))}
                          placeholder="Explain how this estimate was derived and any dependencies..."
                        />
                      </FormField>

                      {/* Transparent live calculation breakdown */}
                      <div className="rounded-xl border br-border bg-[var(--bg-subtle)]/50 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                        <div className="space-y-1">
                          <div className="br-label-eyebrow inline-flex items-center gap-1.5">
                            <Calculator className="h-3.5 w-3.5" /> Transparent proposal calculation
                          </div>
                          <p className="br-text-secondary">
                            {estForm.estimate_type === 'no_additional_charge'
                              ? 'Marked as no additional charge.'
                              : estForm.estimate_type === 'time_only'
                              ? `Labour: ${estForm.additional_hours || '—'} hrs × ${estForm.hourly_rate || '—'} = ${formatMoney(liveEstimate.labour, estForm.currency)}`
                              : estForm.estimate_type === 'fixed_cost'
                              ? `Fixed cost: ${formatMoney(estForm.fixed_cost, estForm.currency)}`
                              : `Labour (${formatMoney(liveEstimate.labour, estForm.currency)}) + Fixed (${formatMoney(estForm.fixed_cost, estForm.currency)})`}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="br-text-muted">Proposed total</div>
                          <div className="text-lg font-mono font-semibold br-text-primary">
                            {formatMoney(liveEstimate.total, estForm.estimate_type === 'no_additional_charge' ? null : estForm.currency)}
                          </div>
                        </div>
                      </div>

                      {!isFinalized && (
                        <div className="flex justify-end">
                          <Button type="submit" disabled={busy}>
                            {busy ? 'Saving...' : 'Save estimate proposal'}
                          </Button>
                        </div>
                      )}
                    </form>
                  </Card>
                )}

                {/* === SUB-TAB 4: CLIENT APPROVAL LINK === */}
                {subTab === 'share' && (
                  <Card className="space-y-5">
                    <CardHeader
                      title="Secure client change-review link"
                      subtitle="Tokens are cryptographically random and stored only as SHA-256 hashes. Clients do not need a BriefReady account."
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                        <div className="br-text-muted">Status</div>
                        <div className="mt-1"><StatusBadge label={STATUS_LABELS[detail.status] || detail.status} dot /></div>
                      </div>
                      <div className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                        <div className="br-text-muted">Expires</div>
                        <div className="font-medium br-text-primary mt-1">{formatDateTime(detail.expires_at)}</div>
                      </div>
                      <div className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                        <div className="br-text-muted">Client decision</div>
                        <div className="font-medium br-text-primary mt-1">
                          {detail.decided_at ? `${detail.client_approver_name || 'Recorded'} (${formatDateTime(detail.decided_at)})` : 'Awaiting decision'}
                        </div>
                      </div>
                    </div>

                    {freshShareUrl && (
                      <div className="rounded-xl border border-[var(--brand-soft-border)] bg-[var(--brand-soft)]/50 p-4 space-y-2">
                        <div className="text-xs font-semibold br-text-primary flex items-center gap-1.5">
                          <Link2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                          Share link (shown once — copy before leaving)
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Input readOnly value={freshShareUrl} className="font-mono text-xs" />
                          <Button variant="secondary" icon={Copy} onClick={copyShareUrl}>
                            Copy
                          </Button>
                          <Button variant="secondary" icon={Send} onClick={() => setNotifyOpen(true)}>
                            Notify client
                          </Button>
                        </div>
                      </div>
                    )}

                    {!isFinalized && (
                      <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t br-border">
                        <FormField label="Link validity (days)" className="w-40">
                          <Input
                            type="number"
                            min="1"
                            max="90"
                            value={expiresDays}
                            onChange={(e) => setExpiresDays(e.target.value)}
                          />
                        </FormField>
                        <div className="flex flex-wrap items-center gap-2">
                          {detail.status === 'published' && (
                            <Button
                              variant="danger"
                              size="sm"
                              icon={Ban}
                              disabled={busy}
                              onClick={() => setRevokeOpen(true)}
                            >
                              Revoke link
                            </Button>
                          )}
                          <Button icon={Send} disabled={busy || detail.items.length === 0} onClick={handlePublish}>
                            {detail.status === 'published' ? 'Regenerate link' : 'Publish client review link'}
                          </Button>
                        </div>
                      </div>
                    )}

                    <p className="text-[11px] br-text-muted flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 text-[var(--brand-primary)] shrink-0" />
                      Private freelancer notes are automatically stripped from the public client portal.
                    </p>
                  </Card>
                )}

                {/* === SUB-TAB 5: AUDIT HISTORY === */}
                {subTab === 'audit' && (
                  <Card className="space-y-3">
                    <CardHeader
                      title="Audit history"
                      subtitle="Immutable trail of detections, freelancer reviews, estimates, and client decisions."
                    />
                    {detail.audit_events.length === 0 ? (
                      <p className="text-xs br-text-muted">No audit events recorded yet.</p>
                    ) : (
                      <div className="divide-y br-border">
                        {detail.audit_events.map((ev) => (
                          <div key={ev.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                            <div className="flex items-start gap-2 min-w-0">
                              <History className="h-3.5 w-3.5 br-text-muted mt-0.5 shrink-0" />
                              <div>
                                <span className="font-medium br-text-primary capitalize">
                                  {ev.action.replace(/_/g, ' ')}
                                </span>{' '}
                                <span className="br-text-muted">by {ev.actor_type}</span>
                                {ev.metadata_json && (
                                  <div className="text-[11px] font-mono br-text-muted mt-0.5 break-all">
                                    {JSON.stringify(ev.metadata_json)}
                                  </div>
                                )}
                              </div>
                            </div>
                            <span className="text-[11px] br-text-muted tabular-nums shrink-0">
                              {formatDateTime(ev.created_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* New Change Request Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log new client change request"
        subtitle="Paste the client message verbatim. It will be locked as immutable source evidence and linked to the latest approved brief baseline."
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={busy}>
              {busy ? 'Saving...' : 'Save change request'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {createError && (
            <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-xs text-[#B42318]">
              {createError}
            </div>
          )}
          <FormField label="Short title" required>
            <Input
              value={createForm.title}
              onChange={(e) => setCreateForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g., Add WhatsApp order alerts & remove wishlist"
            />
          </FormField>
          <FormField label="Original client message (verbatim)" required>
            <Textarea
              rows={5}
              value={createForm.original_request}
              onChange={(e) => setCreateForm((f) => ({ ...f, original_request: e.target.value }))}
              placeholder="Paste the exact email, chat, or call note from the client..."
            />
          </FormField>
          <FormField label="Linked client review response ID (optional)">
            <Input
              type="number"
              min="1"
              value={createForm.linked_review_response_id}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, linked_review_response_id: e.target.value }))
              }
              placeholder="Leave blank if submitted directly"
            />
          </FormField>
        </form>
      </Modal>

      {/* Review / Edit Change Item Modal */}
      <Modal
        open={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title="Review detected change item"
        subtitle={`Original detection "${CLASS_LABELS[editItem?.detected_classification] || ''}" is always preserved for traceability.`}
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditItem(null)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={handleSaveItem} disabled={busy}>
              {busy ? 'Saving...' : 'Save review'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <FormField label="Freelancer interpretation" required>
            <Textarea
              rows={2}
              value={itemForm.requested_requirement || ''}
              onChange={(e) => setItemForm((f) => ({ ...f, requested_requirement: e.target.value }))}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Final classification">
              <Select
                value={itemForm.final_classification || 'unclear'}
                onChange={(e) => setItemForm((f) => ({ ...f, final_classification: e.target.value }))}
              >
                {Object.entries(CLASS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Freelancer decision">
              <Select
                value={itemForm.freelancer_decision || 'pending'}
                onChange={(e) => setItemForm((f) => ({ ...f, freelancer_decision: e.target.value }))}
              >
                {Object.entries(DECISION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Explanation (shown to client)">
            <Textarea
              rows={2}
              value={itemForm.explanation || ''}
              onChange={(e) => setItemForm((f) => ({ ...f, explanation: e.target.value }))}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Group label (optional)">
              <Input
                value={itemForm.group_label || ''}
                onChange={(e) => setItemForm((f) => ({ ...f, group_label: e.target.value }))}
                placeholder="e.g., Notifications"
              />
            </FormField>
            <FormField label="Private freelancer note">
              <Input
                value={itemForm.freelancer_note || ''}
                onChange={(e) => setItemForm((f) => ({ ...f, freelancer_note: e.target.value }))}
                placeholder="Hidden from client link"
              />
            </FormField>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        onConfirm={handleRevoke}
        title="Revoke client review link?"
        message="The currently shared URL will stop working immediately. You can publish a new link later."
        confirmLabel="Revoke link"
        variant="danger"
      />

      <SendNotificationModal
        open={notifyOpen}
        onClose={() => setNotifyOpen(false)}
        projectId={resolvedProjectId}
        projectName={projectObj?.project_name}
        eventType="scope_change"
        actionUrl={freshShareUrl || ''}
        defaultEmail={projectObj?.client?.client_email || ''}
        defaultPhone={projectObj?.client?.client_phone || ''}
        relatedEntityType="scope_change"
        relatedEntityId={detail?.id || null}
      />
    </div>
  );
}
