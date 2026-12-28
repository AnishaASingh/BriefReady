import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  AlertTriangle,
  Shield,
  Clock,
  Calculator,
} from 'lucide-react';
import { scopeChangeService } from '../api/services';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { FormField, Input, Textarea } from '../components/ui/FormInput';
import { LoadingState } from '../components/ui/States';

const CLASS_LABELS = {
  added: 'Added',
  modified: 'Modified',
  removed: 'Removed',
  clarification: 'Clarification',
  unclear: 'Unclear',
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

const STATUS_LABELS = {
  published: 'Pending Review',
  approved: 'Approved',
  partially_approved: 'Partially approved',
  rejected: 'Rejected',
  clarification_requested: 'Clarification requested',
  expired: 'Expired',
  revoked: 'Revoked',
};

function formatMoney(amount, currency) {
  if (amount === null || amount === undefined || amount === '') return 'Not specified';
  const num = Number(amount);
  if (Number.isNaN(num)) return 'Not specified';
  return `${currency ? `${currency} ` : ''}${num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PublicScopeChangeReviewPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);
  const [selectedKeys, setSelectedKeys] = useState([]);

  const [approveOpen, setApproveOpen] = useState(false);
  const [approverName, setApproverName] = useState('');
  const [approvalNote, setApprovalNote] = useState('');

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const [clarifyOpen, setClarifyOpen] = useState(false);
  const [clarifyComment, setClarifyComment] = useState('');

  const [actionError, setActionError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    try {
      const res = await scopeChangeService.getPublic(token);
      setData(res);
      setSelectedKeys((res.items || []).map((i) => i.public_key));
    } catch (err) {
      setErrorState({ status: err.status, message: err.message });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleKey = (key) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleApprove = async () => {
    if (approverName.trim().length < 2) {
      setValidationError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (selectedKeys.length === 0) {
      setValidationError('Select at least one change item to approve.');
      return;
    }
    setValidationError('');
    setSubmitting(true);
    setActionError('');
    try {
      const updated = await scopeChangeService.approvePublic(token, {
        approver_name: approverName.trim(),
        note: approvalNote.trim() || null,
        approved_item_keys: selectedKeys,
      });
      setData(updated);
      setApproveOpen(false);
    } catch (err) {
      setActionError(err.message || 'Could not record approval.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (rejectReason.trim().length < 3) {
      setValidationError('Please enter a brief reason (at least 3 characters).');
      return;
    }
    setValidationError('');
    setSubmitting(true);
    setActionError('');
    try {
      const updated = await scopeChangeService.rejectPublic(token, rejectReason.trim());
      setData(updated);
      setRejectOpen(false);
    } catch (err) {
      setActionError(err.message || 'Could not record rejection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClarify = async () => {
    if (clarifyComment.trim().length < 3) {
      setValidationError('Please enter your question or comment (at least 3 characters).');
      return;
    }
    setValidationError('');
    setSubmitting(true);
    setActionError('');
    try {
      const updated = await scopeChangeService.clarifyPublic(token, clarifyComment.trim());
      setData(updated);
      setClarifyOpen(false);
    } catch (err) {
      setActionError(err.message || 'Could not send clarification request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center px-6">
        <div className="w-full max-w-md"><LoadingState label="Opening scope change review..." /></div>
      </div>
    );
  }

  if (errorState) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col items-center justify-center px-6 text-center">
        <BrandLogo />
        <div className="br-surface rounded-2xl p-8 max-w-md w-full mt-8 space-y-3">
          <div className="h-11 w-11 rounded-full bg-[#FFFAEB] text-[#B54708] flex items-center justify-center mx-auto">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="br-editorial-heading text-3xl br-text-primary">Link unavailable</h1>
          <p className="text-sm br-text-secondary">{errorState.message}</p>
        </div>
      </div>
    );
  }

  const isDecided = ['approved', 'partially_approved', 'rejected'].includes(data.status);
  const est = data.estimate;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      <header className="sticky top-0 z-20 border-b br-border bg-[var(--bg-canvas)]/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo />
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono br-text-muted">{data.change_code}</span>
            <StatusBadge label={STATUS_LABELS[data.status] || data.status} dot />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="rounded-xl border br-border bg-[var(--bg-subtle)]/55 px-4 py-3 text-xs br-text-secondary flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="br-text-primary">How this works:</strong> Review each requested change below.
            Uncheck items you want to defer, then approve selected items, request clarification, or reject.
            Your original approved brief stays unchanged unless you approve.
          </span>
          {data.expires_at && (
            <span className="text-[11px] br-text-muted shrink-0">
              Link expires{' '}
              {new Date(data.expires_at).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
          )}
        </div>

        {/* Outcome banners */}
        {(data.status === 'approved' || data.status === 'partially_approved') && (
          <div className="rounded-xl border border-[#ABEFC6] bg-[#ECFDF3] px-4 py-3 text-xs text-[#067647] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Decision recorded by <strong>{data.client_approver_name}</strong> ({STATUS_LABELS[data.status]}).
              {data.client_decision_note ? ` Note: ${data.client_decision_note}` : ''}
            </span>
          </div>
        )}
        {data.status === 'rejected' && (
          <div className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-xs text-[#B42318]">
            Change request rejected — the approved baseline scope remains unchanged.
            {data.client_decision_note ? ` Reason: ${data.client_decision_note}` : ''}
          </div>
        )}
        {data.status === 'clarification_requested' && (
          <div className="rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-xs text-[#93370D]">
            Clarification requested: <strong>{data.client_decision_note}</strong>
          </div>
        )}

        {/* Heading & baseline */}
        <Card className="space-y-4">
          <div className="space-y-1">
            <div className="br-label-eyebrow">
              {data.project_name} · Scope Change Proposal
              {data.baseline_brief_version ? ` (vs Brief v${data.baseline_brief_version})` : ''}
            </div>
            <h1 className="br-editorial-heading text-3xl sm:text-4xl br-text-primary leading-tight">
              {data.title}
            </h1>
          </div>
          <div className="rounded-lg border-l-[3px] border-l-[var(--brand-primary)] bg-[var(--bg-subtle)]/50 px-4 py-3 text-xs br-text-primary whitespace-pre-wrap leading-relaxed">
            <div className="br-label-eyebrow mb-1">Original request</div>
            {data.original_request}
          </div>
        </Card>

        {/* Change items (with partial approval selection) */}
        <Card className="space-y-4">
          <CardHeader
            title={`Proposed changes (${data.items.length})`}
            subtitle={
              isDecided
                ? 'Final item decisions recorded for this proposal.'
                : 'Uncheck any item you do not want to approve right now for partial approval.'
            }
          />
          <div className="space-y-3">
            {data.items.map((item) => {
              const checked = selectedKeys.includes(item.public_key);
              return (
                <div
                  key={item.public_key}
                  className={`rounded-xl border p-4 space-y-3 transition-colors ${
                    !isDecided && checked
                      ? 'border-[var(--brand-soft-border)] bg-[var(--brand-soft)]/25'
                      : 'br-border bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <label className={`flex items-start gap-2.5 ${isDecided ? '' : 'cursor-pointer'}`}>
                      {!isDecided && (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleKey(item.public_key)}
                          className="mt-1 h-4 w-4 accent-[var(--brand-primary)]"
                        />
                      )}
                      <span className="text-sm font-semibold br-text-primary">
                        {item.requested_requirement}
                      </span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge label={CLASS_LABELS[item.classification] || item.classification} dot />
                      {isDecided && (
                        <StatusBadge
                          label={
                            item.client_item_decision === 'approved'
                              ? 'Approved'
                              : item.client_item_decision === 'rejected'
                              ? 'Rejected'
                              : 'Pending Review'
                          }
                        />
                      )}
                    </div>
                  </div>
                  {item.original_requirement && (
                    <div className="text-xs br-text-muted">
                      <strong>Previous baseline:</strong> {item.original_requirement}
                    </div>
                  )}
                  <p className="text-xs br-text-secondary leading-relaxed">{item.explanation}</p>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Impact summary */}
        {data.impacts?.length > 0 && (
          <Card className="space-y-3">
            <CardHeader title="Impact summary" subtitle="Areas affected by this requested change." />
            <div className="divide-y br-border">
              {data.impacts.map((im, idx) => (
                <div key={idx} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs">
                  <div>
                    <strong className="br-text-primary">
                      {IMPACT_AREA_LABELS[im.area] || im.area}
                    </strong>
                    {im.linked_entity && <span className="br-text-muted"> · {im.linked_entity}</span>}
                    <p className="br-text-secondary mt-0.5">{im.explanation}</p>
                  </div>
                  <StatusBadge label={im.severity.charAt(0).toUpperCase() + im.severity.slice(1)} />
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Read-only proposed estimate */}
        <Card className="space-y-3">
          <CardHeader
            title="Proposed commercial & timeline estimate"
            subtitle="Read-only proposal provided by your freelancer."
          />
          {!est ? (
            <p className="text-xs br-text-muted">No cost or timeline estimate attached to this proposal.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                <div className="br-text-muted flex items-center gap-1"><Calculator className="h-3.5 w-3.5" /> Proposed cost</div>
                <div className="text-base font-mono font-semibold br-text-primary mt-1">
                  {est.estimate_type === 'no_additional_charge'
                    ? 'No additional charge'
                    : formatMoney(est.total_estimate, est.currency)}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                <div className="br-text-muted flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Additional timeline</div>
                <div className="text-base font-mono font-semibold br-text-primary mt-1">
                  {est.additional_days !== null && est.additional_days !== undefined
                    ? `+${est.additional_days} day${est.additional_days === 1 ? '' : 's'}`
                    : 'Not specified'}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                <div className="br-text-muted">Estimate type</div>
                <div className="font-medium br-text-primary mt-1 capitalize">
                  {est.estimate_type.replace(/_/g, ' ')}
                </div>
              </div>
              {est.assumptions_note && (
                <div className="sm:col-span-3 text-xs br-text-secondary bg-[var(--bg-subtle)]/40 rounded-lg p-3 border br-border">
                  <strong className="br-text-primary">Notes &amp; assumptions:</strong> {est.assumptions_note}
                </div>
              )}
            </div>
          )}
        </Card>

        {actionError && (
          <div className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-2.5 text-xs text-[#B42318]">
            {actionError}
          </div>
        )}

        {/* Decision controls */}
        {!isDecided && (
          <div className="br-surface rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <span className="text-[11px] br-text-muted inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[var(--brand-primary)] shrink-0" />
              Approval applies strictly to the {selectedKeys.length} of {data.items.length} selected item{selectedKeys.length === 1 ? '' : 's'}.
            </span>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <Button className="w-full sm:w-auto" variant="secondary" icon={MessageSquareWarning} onClick={() => { setValidationError(''); setClarifyOpen(true); }}>
                Request clarification
              </Button>
              <Button className="w-full sm:w-auto" variant="danger" icon={XCircle} onClick={() => { setValidationError(''); setRejectOpen(true); }}>
                Reject
              </Button>
              <Button
                className="w-full sm:w-auto"
                variant="success"
                icon={CheckCircle2}
                disabled={selectedKeys.length === 0}
                onClick={() => { setValidationError(''); setApproveOpen(true); }}
              >
                {selectedKeys.length < data.items.length
                  ? `Approve ${selectedKeys.length} selected`
                  : 'Approve change'}
              </Button>
            </div>
          </div>
        )}
      </main>

      {/* Approve Modal */}
      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Confirm scope change approval"
        subtitle={`Approving ${selectedKeys.length} of ${data.items.length} item(s). Only selected items will be added to the updated brief version.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setApproveOpen(false)}>Cancel</Button>
            <Button
              variant="success"
              disabled={submitting}
              onClick={handleApprove}
            >
              {submitting ? 'Approving...' : 'Confirm approval'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <FormField label="Your full name" required error={validationError}>
            <Input
              value={approverName}
              onChange={(e) => { setApproverName(e.target.value); setValidationError(''); }}
              placeholder="e.g., Priya Nair"
            />
          </FormField>
          <FormField label="Optional note">
            <Textarea rows={2} value={approvalNote} onChange={(e) => setApprovalNote(e.target.value)} />
          </FormField>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject scope change"
        subtitle="The approved baseline brief will remain untouched."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={submitting}
              onClick={handleReject}
            >
              {submitting ? 'Submitting...' : 'Confirm rejection'}
            </Button>
          </>
        }
      >
        <FormField label="Reason for rejection" required error={validationError}>
          <Textarea rows={3} value={rejectReason} onChange={(e) => { setRejectReason(e.target.value); setValidationError(''); }} />
        </FormField>
      </Modal>

      {/* Clarify Modal */}
      <Modal
        open={clarifyOpen}
        onClose={() => setClarifyOpen(false)}
        title="Request clarification"
        subtitle="Ask your freelancer to clarify scope, impact, or estimate details."
        footer={
          <>
            <Button variant="secondary" onClick={() => setClarifyOpen(false)}>Cancel</Button>
            <Button
              disabled={submitting}
              onClick={handleClarify}
            >
              {submitting ? 'Sending...' : 'Send request'}
            </Button>
          </>
        }
      >
        <FormField label="Your question or comment" required error={validationError}>
          <Textarea rows={3} value={clarifyComment} onChange={(e) => { setClarifyComment(e.target.value); setValidationError(''); }} />
        </FormField>
      </Modal>
    </div>
  );
}
