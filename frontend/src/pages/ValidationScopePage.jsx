import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  ShieldCheck,
  Check,
  X,
  Pencil,
  HelpCircle,
  Lock,
  History,
  Trash2,
  FolderKanban,
  ArrowRight,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { validationService } from '../api/services';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, Input, Textarea, Select } from '../components/ui/FormInput';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';

const DISPLAY_EVIDENCE = {
  evidence_verified: 'Evidence verified',
  evidence_unavailable: 'Evidence unavailable',
  needs_human_review: 'Needs human review',
  reviewed_by_freelancer: 'Reviewed by freelancer',
};

const DISPLAY_DECISION = {
  pending_review: 'Pending Review',
  accepted_by_freelancer: 'Accepted by freelancer',
  edited_by_freelancer: 'Edited by freelancer',
  rejected_by_freelancer: 'Rejected by freelancer',
  needs_clarification: 'Needs Clarification',
};

const DISPLAY_CLASS = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
  review: 'Review',
};

const DISPLAY_SCOPE_STATUS = {
  pending_review: 'Pending Review',
  accepted_working: 'Working assumption',
  edited: 'Edited by freelancer',
  rejected: 'Rejected by freelancer',
  needs_clarification: 'Needs Clarification',
};

const BOUNDARY_META = [
  {
    key: 'confirmed_scope',
    label: 'Confirmed scope',
    description: 'Explicitly requested by the client and supported by verifiable evidence.',
    accent: 'border-t-[#12B76A]',
  },
  {
    key: 'unclear_scope',
    label: 'Unclear scope',
    description: 'Mentioned by the client, but details or expected behaviour are undefined.',
    accent: 'border-t-[#F79009]',
  },
  {
    key: 'proposed_assumption',
    label: 'Proposed assumptions',
    description: 'Working suggestions from AI or freelancer — never confirmed client scope.',
    accent: 'border-t-violet-500',
    dashed: true,
  },
  {
    key: 'explicitly_excluded',
    label: 'Explicitly excluded',
    description: 'Explicitly ruled out of scope. Missing information is NOT excluded.',
    accent: 'border-t-[#141418]',
  },
];

function HighlightedRequest({ text, evidence }) {
  if (!evidence?.matched || evidence.match_start == null || evidence.match_end == null) {
    return (
      <p className="text-[13.5px] br-text-primary leading-[1.7] whitespace-pre-wrap">{text}</p>
    );
  }
  const before = text.slice(0, evidence.match_start);
  const match = text.slice(evidence.match_start, evidence.match_end);
  const after = text.slice(evidence.match_end);
  return (
    <p className="text-[13.5px] br-text-primary leading-[1.7] whitespace-pre-wrap">
      {before}
      <mark className="rounded px-1 py-0.5 bg-[#FEF08A] text-[#141418] font-medium">
        {match}
      </mark>
      {after}
    </p>
  );
}

function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ValidationScopePage({ embeddedProjectId = null, embeddedProject = null }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { projects, projectsLoading, activeProjectId, setActiveProjectId, addToast } = useApp();

  const resolvedProjectId = embeddedProjectId
    ? Number(embeddedProjectId)
    : Number(searchParams.get('projectId')) || activeProjectId || projects[0]?.id || null;

  const selectedProject =
    embeddedProject || projects.find((p) => p.id === resolvedProjectId) || null;

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedReqId, setSelectedReqId] = useState(null);
  const [sectionTab, setSectionTab] = useState('evidence'); // evidence | scope | audit

  // Review modal state
  const [reviewNote, setReviewNote] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [editReqOpen, setEditReqOpen] = useState(false);
  const [editReqForm, setEditReqForm] = useState({});

  // Scope Item / Assumption modal
  const [scopeModalOpen, setScopeModalOpen] = useState(false);
  const [editingScopeItem, setEditingScopeItem] = useState(null);
  const [scopeForm, setScopeForm] = useState({
    title: '',
    description: '',
    boundary: 'proposed_assumption',
    category: 'General',
    source_phrase: '',
    origin: 'freelancer',
  });
  const [savingScope, setSavingScope] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadOverview = useCallback(async (projectId) => {
    if (!projectId) {
      setOverview(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await validationService.getOverview(projectId);
      setOverview(data);
      setSelectedReqId((prev) => {
        if (prev && data.evidence_map?.some((r) => r.requirement_id === prev)) return prev;
        return data.evidence_map?.[0]?.requirement_id ?? null;
      });
    } catch (err) {
      setError(err.message || 'Unable to load validation and scope data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(resolvedProjectId);
  }, [resolvedProjectId, loadOverview]);

  const activeEvidenceItem = useMemo(
    () => overview?.evidence_map?.find((e) => e.requirement_id === selectedReqId) || null,
    [overview, selectedReqId]
  );

  const handleReviewDecision = async (decision, overrides = {}) => {
    if (!activeEvidenceItem || !resolvedProjectId) return;
    setSubmittingReview(true);
    try {
      await validationService.reviewRequirement(resolvedProjectId, activeEvidenceItem.requirement_id, {
        review_decision: decision,
        reviewer_note: reviewNote.trim() || null,
        ...overrides,
      });
      setReviewNote('');
      setEditReqOpen(false);
      await loadOverview(resolvedProjectId);
      addToast(
        `Saved review decision: ${decision.replace(/_/g, ' ')} (freelancer review, not client approval).`,
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Could not save review decision.', 'warning');
    } finally {
      setSubmittingReview(false);
    }
  };

  const openEditRequirement = () => {
    if (!activeEvidenceItem) return;
    setEditReqForm({
      title: activeEvidenceItem.title,
      description: activeEvidenceItem.description,
      classification: activeEvidenceItem.classification,
      reason: activeEvidenceItem.reason,
    });
    setEditReqOpen(true);
  };

  const openAddScopeItem = (defaultBoundary = 'proposed_assumption') => {
    setEditingScopeItem(null);
    setScopeForm({
      title: '',
      description: '',
      boundary: defaultBoundary,
      category: 'General',
      source_phrase: '',
      origin: defaultBoundary === 'proposed_assumption' ? 'freelancer' : 'client_request',
    });
    setScopeModalOpen(true);
  };

  const openEditScopeItem = (item) => {
    setEditingScopeItem(item);
    setScopeForm({
      title: item.title,
      description: item.description,
      boundary: item.boundary,
      category: item.category,
      source_phrase: item.source_phrase || '',
      origin: item.origin,
    });
    setScopeModalOpen(true);
  };

  const handleSaveScopeItem = async (e) => {
    e.preventDefault();
    if (!resolvedProjectId || !scopeForm.title.trim() || !scopeForm.description.trim()) {
      addToast('Title and description are required.', 'warning');
      return;
    }
    setSavingScope(true);
    try {
      if (editingScopeItem) {
        await validationService.updateScopeItem(resolvedProjectId, editingScopeItem.id, {
          title: scopeForm.title.trim(),
          description: scopeForm.description.trim(),
          category: scopeForm.category.trim(),
          source_phrase: scopeForm.source_phrase.trim() || null,
          status: 'edited',
        });
        addToast('Scope item updated.', 'success');
      } else {
        await validationService.createScopeItem(resolvedProjectId, {
          title: scopeForm.title.trim(),
          description: scopeForm.description.trim(),
          boundary: scopeForm.boundary,
          category: scopeForm.category.trim() || 'General',
          source_phrase: scopeForm.source_phrase.trim() || null,
          origin: scopeForm.origin,
          analysis_id: overview?.analysis_id || null,
        });
        addToast('Scope item saved.', 'success');
      }
      setScopeModalOpen(false);
      await loadOverview(resolvedProjectId);
    } catch (err) {
      addToast(err.message || 'Could not save scope item.', 'warning');
    } finally {
      setSavingScope(false);
    }
  };

  const handleScopeStatusChange = async (item, status) => {
    try {
      await validationService.updateScopeItem(resolvedProjectId, item.id, { status });
      await loadOverview(resolvedProjectId);
      addToast(
        status === 'accepted_working'
          ? 'Saved as working assumption (not client approval).'
          : `Status updated to ${status.replace(/_/g, ' ')}.`,
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Could not update status.', 'warning');
    }
  };

  const handleDeleteScopeItem = async () => {
    if (!deleteTarget) return;
    try {
      await validationService.deleteScopeItem(resolvedProjectId, deleteTarget.id);
      await loadOverview(resolvedProjectId);
      addToast('Scope item removed.', 'info');
    } catch (err) {
      addToast(err.message || 'Could not delete item.', 'warning');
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
        description="Create a project first to validate requirements and define scope boundaries."
        actionLabel="Create project"
        onAction={() => navigate('/projects/new')}
      />
    );
  }

  const summary = overview?.summary || {
    confirmed_scope: 0,
    unclear_scope: 0,
    proposed_assumptions: 0,
    explicitly_excluded: 0,
    awaiting_review: 0,
    evidence_issues: 0,
  };

  const scopeByBoundary = {
    confirmed_scope: (overview?.scope_items || []).filter((i) => i.boundary === 'confirmed_scope'),
    unclear_scope: (overview?.scope_items || []).filter((i) => i.boundary === 'unclear_scope'),
    proposed_assumption: (overview?.scope_items || []).filter((i) => i.boundary === 'proposed_assumption'),
    explicitly_excluded: (overview?.scope_items || []).filter((i) => i.boundary === 'explicitly_excluded'),
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${embeddedProjectId ? '' : 'pb-5 border-b br-border'}`}>
        <div className="space-y-1 min-w-0">
          {!embeddedProjectId && (
            <div className="br-label-eyebrow">Module 03 · Evidence &amp; Scope Boundaries</div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className={embeddedProjectId ? 'text-xl font-bold tracking-tight br-text-primary' : 'br-editorial-heading text-4xl br-text-primary'}>
              Validation &amp; Scope Analysis
            </h1>
            {overview?.analysis_version && <StatusBadge label={`Analysis v${overview.analysis_version}`} />}
          </div>
          <p className="text-xs br-text-muted">
            {selectedProject.project_name} · Trace every requirement to verbatim source wording and separate assumptions from confirmed scope.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!embeddedProjectId && projects.length > 0 && (
            <select
              aria-label="Select project"
              value={resolvedProjectId || ''}
              onChange={(e) => setActiveProjectId(Number(e.target.value))}
              className="rounded-lg border br-border bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium br-text-primary focus:border-[var(--brand-primary)] focus:outline-none max-w-[230px]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_code} · {p.project_name}
                </option>
              ))}
            </select>
          )}
          <Button icon={Plus} onClick={() => openAddScopeItem('proposed_assumption')}>
            Add assumption / scope item
          </Button>
        </div>
      </div>

      {error && (
        <ErrorState
          title="Could not load validation data"
          message={error}
          onRetry={() => loadOverview(resolvedProjectId)}
        />
      )}

      {loading ? (
        <LoadingState label="Verifying source evidence against original client request..." />
      ) : (
        <>
          {/* Scope Overview Ledger (strictly real backend counts) */}
          <section aria-label="Scope summary" className="br-surface rounded-xl overflow-hidden">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x br-border">
              {[
                { label: 'Confirmed scope', value: summary.confirmed_scope },
                { label: 'Unclear scope', value: summary.unclear_scope },
                { label: 'Proposed assumptions', value: summary.proposed_assumptions },
                { label: 'Explicit exclusions', value: summary.explicitly_excluded },
                { label: 'Awaiting review', value: summary.awaiting_review },
                { label: 'Evidence issues', value: summary.evidence_issues },
              ].map((m, i) => (
                <div key={m.label} className={`px-4 py-3.5 ${i % 2 === 1 ? 'border-l lg:border-l-0' : ''}`}>
                  <div className="text-[10px] font-semibold uppercase tracking-wider br-text-muted">
                    {m.label}
                  </div>
                  <div className="text-2xl font-bold br-text-primary tabular-nums mt-1.5">
                    {m.value}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Governance reminder */}
          <div className="flex items-start gap-2.5 rounded-xl border br-border bg-[var(--bg-sidebar)] px-4 py-3 text-xs br-text-secondary">
            <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
            <span>
              <strong className="br-text-primary">Evidence &ne; Client Approval.</strong> Freelancer validation and accepted working assumptions help clarify scope internally, but never replace formal client approval.
            </span>
          </div>

          {/* Sub-section navigation */}
          <div className="border-b br-border flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'evidence', label: `Evidence Map (${overview?.evidence_map?.length || 0})` },
              { id: 'scope', label: `Scope Boundaries (${overview?.scope_items?.length || 0})` },
              { id: 'audit', label: `Audit History (${overview?.audit_history?.length || 0})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionTab(tab.id)}
                className={`px-3.5 py-2.5 text-[12.5px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  sectionTab === tab.id
                    ? 'border-[var(--brand-primary)] br-text-primary'
                    : 'border-transparent br-text-muted hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* === TAB 1: EVIDENCE MAP & VALIDATION WORKFLOW === */}
          {sectionTab === 'evidence' && (
            !overview?.has_analysis ? (
              <EmptyState
                icon={ShieldCheck}
                title="No extracted requirements to validate yet"
                description="Run Requirement Intelligence on this project first. Extracted requirements will automatically appear here with live source-phrase verification."
                actionLabel="Open Requirement Intelligence"
                onAction={() =>
                  navigate(
                    embeddedProjectId
                      ? `/projects/${embeddedProjectId}?tab=requirements`
                      : `/requirements?projectId=${resolvedProjectId}`
                  )
                }
              />
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Left requirement list */}
                <div className="xl:col-span-4 br-surface rounded-xl divide-y br-border overflow-hidden">
                  {overview.evidence_map.map((item) => {
                    const isSelected = item.requirement_id === selectedReqId;
                    const evLabel = DISPLAY_EVIDENCE[item.evidence.status] || 'Needs human review';
                    return (
                      <button
                        key={item.requirement_id}
                        type="button"
                        onClick={() => {
                          setSelectedReqId(item.requirement_id);
                          setReviewNote('');
                        }}
                        className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer block ${
                          isSelected ? 'bg-[var(--brand-soft)]/70' : 'hover:bg-[var(--bg-subtle)]/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                          <StatusBadge label={DISPLAY_CLASS[item.classification] || item.classification} dot />
                          <StatusBadge label={evLabel} />
                        </div>
                        <div className="text-[13px] font-semibold br-text-primary mt-1">
                          {item.title}
                        </div>
                        <div className="text-[11px] br-text-muted mt-0.5 flex items-center justify-between">
                          <span>{item.category}</span>
                          <span>{DISPLAY_DECISION[item.latest_review_decision] || 'Pending Review'}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right evidence trail inspector */}
                <div className="xl:col-span-8 space-y-5">
                  {activeEvidenceItem ? (
                    <>
                      {/* Step 1: Original client request with live verbatim highlight */}
                      <section className="br-surface rounded-xl overflow-hidden">
                        <div className="px-5 py-3 border-b br-border bg-[var(--bg-subtle)]/50 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold br-text-primary">
                            1. Original client request (source highlight)
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] br-text-muted">
                            <Lock className="h-3 w-3" /> Read-only
                          </span>
                        </div>
                        <div className="p-5 border-l-[3px] border-l-[var(--brand-primary)]">
                          <HighlightedRequest
                            text={overview.original_request}
                            evidence={activeEvidenceItem.evidence}
                          />
                        </div>
                        <div className="px-5 py-3 border-t br-border text-xs flex flex-wrap items-center justify-between gap-2">
                          <StatusBadge
                            label={DISPLAY_EVIDENCE[activeEvidenceItem.evidence.status] || 'Needs human review'}
                            dot
                          />
                          <span className="br-text-muted text-[11px]">
                            {activeEvidenceItem.evidence.explanation}
                          </span>
                        </div>
                      </section>

                      {/* Step 2 & 3: Requirement + Original AI Interpretation */}
                      <Card className="space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="br-label-eyebrow">2. Extracted requirement &amp; validation result</div>
                            <h2 className="text-lg font-semibold br-text-primary mt-1">
                              {activeEvidenceItem.title}
                            </h2>
                            <div className="flex flex-wrap items-center gap-2 mt-1.5">
                              <StatusBadge label={DISPLAY_CLASS[activeEvidenceItem.classification] || activeEvidenceItem.classification} dot />
                              <span className="text-xs br-text-muted">{activeEvidenceItem.category}</span>
                              <StatusBadge
                                label={DISPLAY_DECISION[activeEvidenceItem.latest_review_decision] || 'Pending Review'}
                              />
                            </div>
                          </div>
                          <Button size="sm" variant="secondary" icon={Pencil} onClick={openEditRequirement}>
                            Edit interpretation
                          </Button>
                        </div>

                        <p className="text-sm br-text-secondary leading-relaxed">
                          {activeEvidenceItem.description}
                        </p>

                        <div className="rounded-lg bg-[var(--bg-subtle)]/70 border br-border p-3 text-xs space-y-1">
                          <div className="font-semibold br-text-primary">AI classification reason</div>
                          <p className="br-text-secondary">{activeEvidenceItem.reason}</p>
                        </div>

                        {/* Warn if confirmed without verified evidence */}
                        {activeEvidenceItem.classification === 'confirmed' && !activeEvidenceItem.evidence.matched && (
                          <div className="flex items-start gap-2 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2.5 text-xs text-[#93370D]">
                            <AlertTriangle className="h-4 w-4 text-[#B54708] shrink-0 mt-0.5" />
                            <span>
                              This item is marked <strong>Confirmed</strong>, but its phrase could not be verified verbatim in the original request. Please review or downgrade to <strong>Review</strong>.
                            </span>
                          </div>
                        )}

                        {/* Traceability snapshot when edited */}
                        {activeEvidenceItem.original_ai_title &&
                          (activeEvidenceItem.original_ai_title !== activeEvidenceItem.title ||
                            activeEvidenceItem.original_ai_classification !== activeEvidenceItem.classification ||
                            activeEvidenceItem.original_ai_description !== activeEvidenceItem.description) && (
                            <div className="rounded-lg border border-dashed br-border p-3 text-xs space-y-1 bg-[var(--bg-sidebar)]">
                              <div className="font-semibold br-text-primary">
                                Original AI interpretation (preserved for traceability)
                              </div>
                              <div className="br-text-secondary">
                                <strong>{activeEvidenceItem.original_ai_title}</strong> ({activeEvidenceItem.original_ai_classification}) — {activeEvidenceItem.original_ai_description}
                              </div>
                            </div>
                          )}

                        {/* Step 4: Freelancer Validation Decision Controls */}
                        <div className="pt-4 border-t br-border space-y-3">
                          <div className="br-label-eyebrow">3. Freelancer validation decision (not client approval)</div>
                          <Textarea
                            rows={2}
                            placeholder="Optional reviewer note explaining why you accepted, edited, rejected, or flagged this requirement..."
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant="success"
                              icon={Check}
                              disabled={submittingReview}
                              onClick={() => handleReviewDecision('accepted_by_freelancer')}
                            >
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={Pencil}
                              disabled={submittingReview}
                              onClick={openEditRequirement}
                            >
                              Edit &amp; save
                            </Button>
                            <Button
                              size="sm"
                              variant="subtle"
                              icon={HelpCircle}
                              disabled={submittingReview}
                              onClick={() => handleReviewDecision('needs_clarification')}
                            >
                              Needs clarification
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              icon={X}
                              disabled={submittingReview}
                              onClick={() => handleReviewDecision('rejected_by_freelancer')}
                            >
                              Reject
                            </Button>
                          </div>
                        </div>
                      </Card>
                    </>
                  ) : null}
                </div>
              </div>
            )
          )}

          {/* === TAB 2: SCOPE BOUNDARIES & ASSUMPTIONS === */}
          {sectionTab === 'scope' && (
            <div className="space-y-5">
              <div className="flex items-start gap-2 rounded-xl border br-border bg-[var(--bg-subtle)]/60 px-4 py-2.5 text-xs br-text-secondary">
                <Info className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                <span>
                  Missing information is <strong>never</strong> automatically classified as excluded scope. Proposed assumptions stay visually dashed and separate from confirmed client scope.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {BOUNDARY_META.map((col) => {
                  const items = scopeByBoundary[col.key];
                  return (
                    <Card key={col.key} className={`border-t-4 ${col.accent} space-y-3`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold br-text-primary">
                            {col.label} ({items.length})
                          </h3>
                          <p className="text-[11px] br-text-muted mt-0.5">{col.description}</p>
                        </div>
                        <Button size="sm" variant="ghost" icon={Plus} onClick={() => openAddScopeItem(col.key)}>
                          Add
                        </Button>
                      </div>

                      {items.length === 0 ? (
                        <p className="text-xs br-text-muted italic py-4 text-center rounded-lg border border-dashed br-border">
                          No entries recorded in {col.label.toLowerCase()}.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {items.map((item) => (
                            <div
                              key={item.id}
                              className={`rounded-xl border p-3.5 space-y-2 ${
                                col.dashed
                                  ? 'border-dashed border-violet-300 bg-violet-50/40 dark:bg-violet-500/10'
                                  : 'br-border bg-[var(--bg-surface)]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <StatusBadge
                                      label={DISPLAY_SCOPE_STATUS[item.status] || 'Pending Review'}
                                      dashed={col.dashed}
                                    />
                                    <span className="text-[10px] font-medium br-text-muted capitalize">
                                      Origin: {item.origin.replace('_', ' ')}
                                    </span>
                                  </div>
                                  <h4 className="text-xs font-semibold br-text-primary mt-1.5">
                                    {item.title}
                                  </h4>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditScopeItem(item)}
                                    className="p-1 rounded br-text-muted hover:text-[var(--brand-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                                    aria-label="Edit scope item"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(item)}
                                    className="p-1 rounded br-text-muted hover:text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                                    aria-label="Delete scope item"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-xs br-text-secondary leading-relaxed">{item.description}</p>
                              {item.source_phrase && (
                                <p className="text-[11px] br-text-muted italic">
                                  Source: &ldquo;{item.source_phrase}&rdquo;
                                </p>
                              )}
                              {col.key === 'proposed_assumption' && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-dashed border-violet-200">
                                  <Button
                                    size="sm"
                                    variant={item.status === 'accepted_working' ? 'success' : 'secondary'}
                                    onClick={() => handleScopeStatusChange(item, 'accepted_working')}
                                  >
                                    Accept as working
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleScopeStatusChange(item, 'needs_clarification')}
                                  >
                                    Clarify with client
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleScopeStatusChange(item, 'rejected')}
                                  >
                                    Reject
                                  </Button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* === TAB 3: AUDIT HISTORY === */}
          {sectionTab === 'audit' && (
            <Card>
              <CardHeader
                title="Validation & scope audit history"
                subtitle="Chronological log of freelancer reviews, assumption decisions, and scope changes"
              />
              {!overview?.audit_history?.length ? (
                <p className="text-xs br-text-muted py-6 text-center">
                  No audit events recorded yet. Review a requirement or add a scope item to begin tracking history.
                </p>
              ) : (
                <div className="divide-y br-border">
                  {overview.audit_history.map((a) => (
                    <div key={a.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                      <div className="flex items-start gap-2.5">
                        <History className="h-3.5 w-3.5 br-text-muted shrink-0 mt-0.5" />
                        <div>
                          <div className="br-text-primary font-medium">{a.summary}</div>
                          <div className="text-[10.5px] br-text-muted mt-0.5 capitalize">
                            {a.entity_type.replace('_', ' ')} · {a.action.replace('_', ' ')}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] br-text-muted tabular-nums shrink-0">
                        {formatDateTime(a.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </>
      )}

      {/* Edit Requirement Modal */}
      <Modal
        open={editReqOpen}
        onClose={() => setEditReqOpen(false)}
        title="Edit requirement interpretation"
        subtitle="The original AI interpretation is automatically preserved for traceability."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditReqOpen(false)}>Cancel</Button>
            <Button
              disabled={submittingReview}
              onClick={() =>
                handleReviewDecision('edited_by_freelancer', {
                  title: editReqForm.title,
                  description: editReqForm.description,
                  classification: editReqForm.classification,
                  reason: editReqForm.reason,
                })
              }
            >
              {submittingReview ? 'Saving...' : 'Save edited review'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <FormField label="Title">
            <Input
              value={editReqForm.title || ''}
              onChange={(e) => setEditReqForm((f) => ({ ...f, title: e.target.value }))}
            />
          </FormField>
          <FormField label="Classification">
            <Select
              value={editReqForm.classification || 'review'}
              onChange={(e) => setEditReqForm((f) => ({ ...f, classification: e.target.value }))}
            >
              <option value="confirmed">Confirmed</option>
              <option value="unclear">Unclear</option>
              <option value="missing">Missing</option>
              <option value="review">Review</option>
            </Select>
          </FormField>
          <FormField label="Description">
            <Textarea
              rows={3}
              value={editReqForm.description || ''}
              onChange={(e) => setEditReqForm((f) => ({ ...f, description: e.target.value }))}
            />
          </FormField>
          <FormField label="Classification reason">
            <Textarea
              rows={2}
              value={editReqForm.reason || ''}
              onChange={(e) => setEditReqForm((f) => ({ ...f, reason: e.target.value }))}
            />
          </FormField>
        </div>
      </Modal>

      {/* Add / Edit Scope Item or Assumption Modal */}
      <Modal
        open={scopeModalOpen}
        onClose={() => setScopeModalOpen(false)}
        title={editingScopeItem ? 'Edit scope item' : 'Add scope item or assumption'}
        subtitle="Proposed assumptions are never automatically converted into confirmed client requirements."
        footer={
          <>
            <Button variant="secondary" onClick={() => setScopeModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveScopeItem} disabled={savingScope}>
              {savingScope ? 'Saving...' : editingScopeItem ? 'Save changes' : 'Create item'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveScopeItem} className="space-y-3.5">
          {!editingScopeItem && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Scope boundary">
                <Select
                  value={scopeForm.boundary}
                  onChange={(e) => setScopeForm((f) => ({ ...f, boundary: e.target.value }))}
                >
                  <option value="proposed_assumption">Proposed assumption</option>
                  <option value="explicitly_excluded">Explicitly excluded</option>
                  <option value="unclear_scope">Unclear scope</option>
                  <option value="confirmed_scope">Confirmed scope</option>
                </Select>
              </FormField>
              <FormField label="Origin">
                <Select
                  value={scopeForm.origin}
                  onChange={(e) => setScopeForm((f) => ({ ...f, origin: e.target.value }))}
                >
                  <option value="freelancer">Freelancer</option>
                  <option value="ai_suggestion">AI suggestion</option>
                  <option value="client_request">Client request</option>
                </Select>
              </FormField>
            </div>
          )}
          <FormField label="Title" required>
            <Input
              placeholder="e.g., Use email/password authentication"
              value={scopeForm.title}
              onChange={(e) => setScopeForm((f) => ({ ...f, title: e.target.value }))}
            />
          </FormField>
          <FormField label="Category">
            <Input
              placeholder="e.g., Authentication, Payments, Hosting"
              value={scopeForm.category}
              onChange={(e) => setScopeForm((f) => ({ ...f, category: e.target.value }))}
            />
          </FormField>
          <FormField label="Description / rationale" required>
            <Textarea
              rows={3}
              placeholder={
                scopeForm.boundary === 'explicitly_excluded'
                  ? 'Explain the explicit exclusion statement (at least 10 chars or quote source phrase).'
                  : 'Describe the item or proposed working assumption clearly.'
              }
              value={scopeForm.description}
              onChange={(e) => setScopeForm((f) => ({ ...f, description: e.target.value }))}
            />
          </FormField>
          <FormField label="Source phrase (optional)" hint="Only quote text that actually appears in the client request.">
            <Input
              placeholder="Exact quote if applicable"
              value={scopeForm.source_phrase}
              onChange={(e) => setScopeForm((f) => ({ ...f, source_phrase: e.target.value }))}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteScopeItem}
        title="Remove this scope item?"
        message={`This removes "${deleteTarget?.title}" and records the deletion in the audit history.`}
        confirmLabel="Remove"
        variant="danger"
      />
    </div>
  );
}
