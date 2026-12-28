import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  RefreshCw,
  Send,
  Copy,
  Link2,
  Ban,
  Pencil,
  Trash2,
  Eye,
  FolderKanban,
  Inbox,
  History,
  Check,
  Shield,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { clientReviewService } from '../api/services';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, Input, Textarea, Select } from '../components/ui/FormInput';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';
import { SendNotificationModal } from '../components/notifications/SendNotificationModal';

const DISPLAY_STATUS = {
  draft: 'Draft',
  published: 'Published',
  submitted: 'Submitted',
  expired: 'Expired',
  revoked: 'Revoked',
};

const DISPLAY_CAT = {
  important_decision: 'Important decision',
  recommended_default: 'Recommended default',
  optional_preference: 'Optional preference',
};

const DISPLAY_RESP = {
  accepted: 'Accepted',
  changed: 'Changed',
  deferred: 'Deferred',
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

export default function ClientDecisionInboxPage({ embeddedProjectId = null, embeddedProject = null }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { projects, projectsLoading, activeProjectId, setActiveProjectId, addToast } = useApp();

  const resolvedProjectId = embeddedProjectId
    ? Number(embeddedProjectId)
    : Number(searchParams.get('projectId')) || activeProjectId || projects[0]?.id || null;

  const selectedProject =
    embeddedProject || projects.find((p) => p.id === resolvedProjectId) || null;

  const [reviews, setReviews] = useState([]);
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [subTab, setSubTab] = useState('decisions'); // decisions | share | responses | audit

  // Raw link returned ONLY once when publishing or regenerating (never stored raw in DB)
  const [latestShareLink, setLatestShareLink] = useState(null);
  const [expiresDays, setExpiresDays] = useState(14);
  const [publishing, setPublishing] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);

  // Edit decision modal
  const [editingDecision, setEditingDecision] = useState(null);
  const [decisionForm, setDecisionForm] = useState({});
  const [savingDecision, setSavingDecision] = useState(false);

  const loadList = useCallback(async (projectId, preferredReviewId = null) => {
    if (!projectId) {
      setReviews([]);
      setDetail(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const list = await clientReviewService.list(projectId);
      setReviews(list || []);
      const targetId =
        preferredReviewId && list.some((r) => r.id === preferredReviewId)
          ? preferredReviewId
          : list[0]?.id ?? null;
      setSelectedReviewId(targetId);
      if (targetId) {
        const d = await clientReviewService.getDetail(projectId, targetId);
        setDetail(d);
      } else {
        setDetail(null);
      }
    } catch (err) {
      setError(err.message || 'Could not load client reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLatestShareLink(null);
    loadList(resolvedProjectId);
  }, [resolvedProjectId, loadList]);

  const handleSelectReview = async (revId) => {
    setSelectedReviewId(Number(revId));
    setLatestShareLink(null);
    try {
      const d = await clientReviewService.getDetail(resolvedProjectId, Number(revId));
      setDetail(d);
    } catch (err) {
      addToast(err.message || 'Could not load review version.', 'warning');
    }
  };

  const handleGenerate = async () => {
    if (!resolvedProjectId || generating) return;
    setGenerating(true);
    try {
      const generated = await clientReviewService.generate(resolvedProjectId, {});
      setLatestShareLink(null);
      await loadList(resolvedProjectId, generated.id);
      addToast(
        `Review v${generated.review_version} updated (${generated.counts.total} decision(s)).`,
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Could not generate review decisions.', 'warning');
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async (regenerate = false) => {
    if (!detail) return;
    setPublishing(true);
    try {
      const share = regenerate
        ? await clientReviewService.regenerateLink(resolvedProjectId, detail.id, expiresDays)
        : await clientReviewService.publish(resolvedProjectId, detail.id, expiresDays);
      const fullUrl = `${window.location.origin}${share.share_path}`;
      setLatestShareLink({ url: fullUrl, expiresAt: share.expires_at });
      await loadList(resolvedProjectId, detail.id);
      setSubTab('share');
      addToast(
        regenerate
          ? 'New secure review link generated. Previous link is now invalid.'
          : 'Client review published. Copy the secure link below to share.',
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Could not publish review.', 'warning');
    } finally {
      setPublishing(false);
    }
  };

  const handleRevoke = async () => {
    if (!detail) return;
    try {
      const updated = await clientReviewService.revoke(resolvedProjectId, detail.id);
      setDetail(updated);
      setLatestShareLink(null);
      await loadList(resolvedProjectId, detail.id);
      addToast('Review link revoked immediately.', 'info');
    } catch (err) {
      addToast(err.message || 'Could not revoke review link.', 'warning');
    }
  };

  const handleCopy = () => {
    if (!latestShareLink?.url) return;
    navigator.clipboard?.writeText(latestShareLink.url).catch(() => {});
    addToast('Client review link copied to clipboard.', 'success');
  };

  const openEditDecision = (d) => {
    setEditingDecision(d);
    setDecisionForm({
      category: d.category,
      priority: d.priority,
      is_required: d.is_required,
      question: d.question,
      plain_explanation: d.plain_explanation,
      why_it_matters: d.why_it_matters,
    });
  };

  const handleSaveDecision = async (e) => {
    e.preventDefault();
    if (!editingDecision || !detail) return;
    setSavingDecision(true);
    try {
      const updated = await clientReviewService.update(resolvedProjectId, detail.id, {
        decisions: [{ id: editingDecision.id, ...decisionForm }],
      });
      setDetail(updated);
      setEditingDecision(null);
      addToast('Decision updated.', 'success');
    } catch (err) {
      addToast(err.message || 'Could not update decision.', 'warning');
    } finally {
      setSavingDecision(false);
    }
  };

  const handleRemoveDecision = async (decisionId) => {
    if (!detail) return;
    try {
      const updated = await clientReviewService.update(resolvedProjectId, detail.id, {
        remove_decision_ids: [decisionId],
      });
      setDetail(updated);
      addToast('Decision removed from this review.', 'info');
    } catch (err) {
      addToast(err.message || 'Could not remove decision.', 'warning');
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
        description="Create a project first to generate a consolidated client review."
        actionLabel="Create project"
        onAction={() => navigate('/projects/new')}
      />
    );
  }

  const counts = detail?.counts || {
    total: 0,
    important: 0,
    recommended_defaults: 0,
    optional_preferences: 0,
    answered: 0,
    deferred: 0,
  };
  const isSubmitted = detail?.status === 'submitted';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${embeddedProjectId ? '' : 'pb-5 border-b br-border'}`}>
        <div className="space-y-1 min-w-0">
          {!embeddedProjectId && (
            <div className="br-label-eyebrow">Module 05 · Secure Client Portal</div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className={embeddedProjectId ? 'text-xl font-bold tracking-tight br-text-primary' : 'br-editorial-heading text-4xl br-text-primary'}>
              Client Decision Inbox
            </h1>
            {detail && <StatusBadge label={DISPLAY_STATUS[detail.status] || 'Draft'} dot />}
            {detail && <StatusBadge label={`v${detail.review_version}`} />}
          </div>
          <p className="text-xs br-text-muted">
            {selectedProject.project_name} · Generate a single plain-language review link so clients can decide without logging in.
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
          {reviews.length > 1 && (
            <select
              aria-label="Review version"
              value={selectedReviewId || ''}
              onChange={(e) => handleSelectReview(e.target.value)}
              className="rounded-lg border br-border bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-medium br-text-primary"
            >
              {reviews.map((r) => (
                <option key={r.id} value={r.id}>
                  v{r.review_version} · {DISPLAY_STATUS[r.status] || r.status}
                </option>
              ))}
            </select>
          )}
          <Button icon={detail ? RefreshCw : Sparkles} disabled={generating} onClick={handleGenerate}>
            {generating ? 'Generating...' : detail ? 'Generate / sync decisions' : 'Generate client review'}
          </Button>
        </div>
      </div>

      {error && (
        <ErrorState
          title="Could not load client reviews"
          message={error}
          onRetry={() => loadList(resolvedProjectId, selectedReviewId)}
        />
      )}

      {loading ? (
        <LoadingState label="Loading consolidated client review..." />
      ) : !detail ? (
        <EmptyState
          icon={Inbox}
          title="No client review generated yet"
          description="BriefReady builds plain-language client decisions directly from your saved analysis, ambiguities, missing info, proposed assumptions, and blueprint roles — skipping anything already answered."
          actionLabel={generating ? 'Generating...' : 'Generate client review'}
          onAction={handleGenerate}
        />
      ) : (
        <>
          {/* Overview ledger */}
          <section className="br-surface rounded-xl overflow-hidden">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x br-border">
              {[
                { label: 'Total decisions', value: counts.total },
                { label: 'Important', value: counts.important },
                { label: 'Recommended defaults', value: counts.recommended_defaults },
                { label: 'Optional preferences', value: counts.optional_preferences },
                { label: 'Answered', value: counts.answered },
                { label: 'Deferred', value: counts.deferred },
              ].map((m, i) => (
                <div key={m.label} className={`px-4 py-3.5 ${i % 2 === 1 ? 'border-l lg:border-l-0' : ''}`}>
                  <div className="text-[10px] font-semibold uppercase tracking-wider br-text-muted">{m.label}</div>
                  <div className="text-2xl font-bold br-text-primary tabular-nums mt-1.5">{m.value}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Sub-tabs */}
          <div className="border-b br-border flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center gap-1">
              {[
                { id: 'decisions', label: `Decisions (${counts.total})` },
                { id: 'share', label: 'Share Link & Security' },
                { id: 'responses', label: `Responses (${counts.answered + counts.deferred})` },
                { id: 'audit', label: `Audit (${detail.audit_events?.length || 0})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`px-3.5 py-2.5 text-[12.5px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    subTab === tab.id
                      ? 'border-[var(--brand-primary)] br-text-primary'
                      : 'border-transparent br-text-muted hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <Button size="sm" variant="ghost" icon={Eye} onClick={() => setPreviewOpen(true)}>
              Preview client view
            </Button>
          </div>

          {/* === TAB 1: DECISION MANAGEMENT === */}
          {subTab === 'decisions' && (
            detail.decisions.length === 0 ? (
              <EmptyState
                title="No unresolved decisions to ask"
                description="All project items are either answered already or no unresolved analysis/scope records exist yet."
              />
            ) : (
              <div className="space-y-3">
                {detail.decisions.map((d) => (
                  <Card key={d.id} className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge label={DISPLAY_CAT[d.category] || d.category} />
                          <span className="text-[10.5px] font-medium br-text-muted">
                            {d.is_required ? 'Required' : 'Optional'}
                          </span>
                          {d.is_freelancer_edited && (
                            <span className="text-[10.5px] font-medium text-[var(--brand-text)]">
                              · Edited by freelancer
                            </span>
                          )}
                          {d.response && (
                            <StatusBadge label={DISPLAY_RESP[d.response.response_type] || d.response.response_type} dot />
                          )}
                        </div>
                        <h3 className="text-sm font-semibold br-text-primary">{d.question}</h3>
                      </div>
                      {!isSubmitted && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditDecision(d)}
                            className="p-1.5 rounded br-text-muted hover:text-[var(--brand-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                            aria-label="Edit decision"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveDecision(d.id)}
                            className="p-1.5 rounded br-text-muted hover:text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                            aria-label="Remove decision"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-xs br-text-secondary leading-relaxed">{d.plain_explanation}</p>
                    <p className="text-[11px] br-text-muted">
                      <strong>Why it matters:</strong> {d.why_it_matters}
                    </p>
                    {d.recommended_option && (
                      <div className="rounded-lg bg-[var(--brand-soft)]/60 border border-[var(--brand-soft-border)] px-3 py-2 text-[11px] text-[var(--brand-text)]">
                        <strong>Suggested recommendation:</strong> {d.recommended_option}
                        {d.recommendation_explanation ? ` — ${d.recommendation_explanation}` : ''}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )
          )}

          {/* === TAB 2: SHARE LINK & SECURITY === */}
          {subTab === 'share' && (
            <Card className="space-y-5 max-w-2xl">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-[var(--brand-soft)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
                  <Shield className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold br-text-primary">Secure token-based client link</h3>
                  <p className="text-xs br-text-muted mt-0.5 leading-relaxed">
                    Only the cryptographic SHA-256 hash is stored in MySQL. The raw share URL is displayed only when you publish or regenerate the link.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border br-border p-3">
                  <div className="br-text-muted">Review status</div>
                  <div className="mt-1"><StatusBadge label={DISPLAY_STATUS[detail.status] || detail.status} dot /></div>
                </div>
                <div className="rounded-lg border br-border p-3">
                  <div className="br-text-muted">Expires</div>
                  <div className="font-medium br-text-primary mt-1">{formatDateTime(detail.expires_at)}</div>
                </div>
              </div>

              {latestShareLink ? (
                <div className="space-y-2">
                  <div className="br-label-eyebrow">Active share URL (copy now — not stored raw on server)</div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      readOnly
                      value={latestShareLink.url}
                      className="flex-1 rounded-lg border br-border bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono br-text-primary"
                    />
                    <Button size="sm" icon={Copy} onClick={handleCopy}>Copy link</Button>
                    <Button size="sm" variant="secondary" icon={Send} onClick={() => setNotifyOpen(true)}>
                      Email / WhatsApp
                    </Button>
                  </div>
                </div>
              ) : detail.status === 'published' ? (
                <p className="text-xs br-text-muted rounded-lg border border-dashed br-border px-4 py-3">
                  A link is currently active, but its raw token is never stored. Click <strong>Regenerate link</strong> if you need a new copyable URL (this immediately invalidates the old link).
                </p>
              ) : null}

              {!isSubmitted && (
                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t br-border">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="br-text-muted">Expiry:</span>
                    <select
                      aria-label="Link expiry days"
                      value={expiresDays}
                      onChange={(e) => setExpiresDays(Number(e.target.value))}
                      className="rounded border br-border bg-[var(--bg-surface)] px-2 py-1.5 text-xs br-text-primary"
                    >
                      {[7, 14, 30, 60].map((d) => (
                        <option key={d} value={d}>{d} days</option>
                      ))}
                    </select>
                  </div>
                  {detail.status === 'draft' || detail.status === 'revoked' || detail.status === 'expired' ? (
                    <Button icon={Send} disabled={publishing} onClick={() => handlePublish(false)}>
                      {publishing ? 'Publishing...' : 'Publish & create link'}
                    </Button>
                  ) : (
                    <>
                      <Button variant="secondary" icon={Link2} disabled={publishing} onClick={() => handlePublish(true)}>
                        Regenerate link
                      </Button>
                      <Button variant="secondary" icon={Send} onClick={() => setNotifyOpen(true)}>
                        Notify client
                      </Button>
                      <Button variant="danger" icon={Ban} onClick={() => setRevokeOpen(true)}>
                        Revoke link
                      </Button>
                    </>
                  )}
                </div>
              )}
            </Card>
          )}

          {/* === TAB 3: CLIENT RESPONSES === */}
          {subTab === 'responses' && (
            <Card>
              <CardHeader
                title="Client responses"
                subtitle={
                  detail.submitted_at
                    ? `Submitted ${formatDateTime(detail.submitted_at)} — ready to reconcile before preparing the brief`
                    : 'No final submission yet. Saved draft responses appear below.'
                }
              />
              {detail.decisions.every((d) => !d.response) ? (
                <p className="text-xs br-text-muted py-6 text-center">
                  No client responses recorded yet.
                </p>
              ) : (
                <div className="divide-y br-border">
                  {detail.decisions.map((d) => (
                    <div key={d.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold br-text-primary">{d.question}</span>
                        {d.response ? (
                          <StatusBadge label={DISPLAY_RESP[d.response.response_type] || d.response.response_type} dot />
                        ) : (
                          <StatusBadge label="Not started" />
                        )}
                      </div>
                      {d.response && (
                        <div className="text-xs br-text-secondary space-y-1">
                          {d.response.selected_option && (
                            <div><strong>Selected:</strong> {d.response.selected_option}</div>
                          )}
                          {d.response.custom_response && (
                            <div><strong>Custom answer:</strong> {d.response.custom_response}</div>
                          )}
                          {d.response.client_comment && (
                            <div className="italic br-text-muted">Comment: &ldquo;{d.response.client_comment}&rdquo;</div>
                          )}
                          <div className="text-[10.5px] br-text-muted tabular-nums">
                            {formatDateTime(d.response.responded_at)}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-4 pt-3 border-t br-border text-[11px] br-text-muted">
                Note: Client responses do <strong>not</strong> silently overwrite original requirements or approved scope. Reconcile them deliberately before preparing the Project Brief.
              </div>
            </Card>
          )}

          {/* === TAB 4: AUDIT === */}
          {subTab === 'audit' && (
            <Card>
              <CardHeader title="Review audit log" subtitle="Chronological freelancer and client events" />
              {!detail.audit_events?.length ? (
                <p className="text-xs br-text-muted py-4 text-center">No audit events recorded yet.</p>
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

      {/* Client Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Client view preview"
        subtitle="Exactly what your client sees — no internal risk notes, source IDs, or private analysis."
        maxWidth="max-w-2xl"
        footer={<Button variant="secondary" onClick={() => setPreviewOpen(false)}>Close preview</Button>}
      >
        {detail && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[var(--bg-sidebar)] p-4">
              <div className="br-label-eyebrow">{selectedProject.project_name}</div>
              <h3 className="br-editorial-heading text-2xl br-text-primary mt-0.5">{detail.title}</h3>
              <p className="text-xs br-text-secondary mt-1">{detail.intro_message}</p>
            </div>
            {detail.decisions.map((d) => (
              <div key={d.id} className="rounded-xl border br-border p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider br-text-muted">
                    {DISPLAY_CAT[d.category]}
                  </span>
                  {d.is_required && <span className="text-[10.5px] text-[#B42318] font-medium">Required</span>}
                </div>
                <div className="text-sm font-semibold br-text-primary">{d.question}</div>
                <p className="text-xs br-text-secondary">{d.plain_explanation}</p>
                {d.recommended_option && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-[var(--brand-text)] bg-[var(--brand-soft)] px-2.5 py-1 rounded-full">
                    <Check className="h-3 w-3" /> Suggestion: {d.recommended_option}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Edit Decision Modal */}
      <Modal
        open={Boolean(editingDecision)}
        onClose={() => setEditingDecision(null)}
        title="Edit client decision"
        subtitle="Keep questions clear and non-technical for your client."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingDecision(null)}>Cancel</Button>
            <Button onClick={handleSaveDecision} disabled={savingDecision}>
              {savingDecision ? 'Saving...' : 'Save decision'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveDecision} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Section">
              <Select
                value={decisionForm.category || 'important_decision'}
                onChange={(e) => setDecisionForm((f) => ({ ...f, category: e.target.value }))}
              >
                <option value="important_decision">Important Decision</option>
                <option value="recommended_default">Recommended Default</option>
                <option value="optional_preference">Optional Preference</option>
              </Select>
            </FormField>
            <FormField label="Required?">
              <Select
                value={decisionForm.is_required ? 'true' : 'false'}
                onChange={(e) => setDecisionForm((f) => ({ ...f, is_required: e.target.value === 'true' }))}
              >
                <option value="true">Required</option>
                <option value="false">Optional</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Question">
            <Textarea
              rows={2}
              value={decisionForm.question || ''}
              onChange={(e) => setDecisionForm((f) => ({ ...f, question: e.target.value }))}
            />
          </FormField>
          <FormField label="Plain-language explanation">
            <Textarea
              rows={2}
              value={decisionForm.plain_explanation || ''}
              onChange={(e) => setDecisionForm((f) => ({ ...f, plain_explanation: e.target.value }))}
            />
          </FormField>
          <FormField label="Why it matters">
            <Input
              value={decisionForm.why_it_matters || ''}
              onChange={(e) => setDecisionForm((f) => ({ ...f, why_it_matters: e.target.value }))}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        onConfirm={handleRevoke}
        title="Revoke this client review link?"
        message="The client will immediately lose access through this link. You can republish a fresh link later if needed."
        confirmLabel="Revoke link"
        variant="danger"
      />

      <SendNotificationModal
        open={notifyOpen}
        onClose={() => setNotifyOpen(false)}
        projectId={resolvedProjectId}
        projectName={selectedProject?.project_name}
        eventType="client_review_invite"
        actionUrl={latestShareLink?.url || ''}
        defaultEmail={selectedProject?.client?.client_email || ''}
        defaultPhone={selectedProject?.client?.client_phone || ''}
        relatedEntityType="client_review"
        relatedEntityId={detail?.id || null}
      />
    </div>
  );
}
