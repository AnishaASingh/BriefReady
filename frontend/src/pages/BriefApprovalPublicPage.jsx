import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, MessageSquareWarning, AlertTriangle, Shield } from 'lucide-react';
import { briefService } from '../api/services';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { FormField, Input, Textarea } from '../components/ui/FormInput';
import { LoadingState } from '../components/ui/States';
import { BriefDocumentView } from './BriefApprovalPage';

export default function BriefApprovalPublicPage() {
  const { token } = useParams();
  const [brief, setBrief] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);

  const [approveOpen, setApproveOpen] = useState(false);
  const [approverName, setApproverName] = useState('');
  const [approvalNote, setApprovalNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [changesOpen, setChangesOpen] = useState(false);
  const [comment, setComment] = useState('');

  const loadBrief = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    try {
      setBrief(await briefService.getPublic(token));
    } catch (err) {
      setErrorState({ status: err.status, message: err.message });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadBrief();
  }, [loadBrief]);

  const handleApprove = async () => {
    if (approverName.trim().length < 2) return;
    setSubmitting(true);
    try {
      const updated = await briefService.approvePublic(token, {
        approver_name: approverName.trim(),
        approval_note: approvalNote.trim() || null,
      });
      setBrief(updated);
      setApproveOpen(false);
    } catch (err) {
      setErrorState({ status: err.status, message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestChanges = async () => {
    if (comment.trim().length < 5) return;
    setSubmitting(true);
    try {
      const updated = await briefService.requestChangesPublic(token, comment.trim());
      setBrief(updated);
      setChangesOpen(false);
      setComment('');
    } catch (err) {
      setErrorState({ status: err.status, message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center px-6">
        <div className="w-full max-w-md"><LoadingState label="Opening project brief..." /></div>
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

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      <header className="sticky top-0 z-20 border-b br-border bg-[var(--bg-canvas)]/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo />
          <span className="text-xs font-mono br-text-muted">Version v{brief.brief_version}</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {brief.status === 'approved' && (
          <div className="rounded-xl border border-[#ABEFC6] bg-[#ECFDF3] px-4 py-3 text-xs text-[#067647] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Thank you! Version <strong>v{brief.brief_version}</strong> was approved by <strong>{brief.approver_name}</strong>.
            </span>
          </div>
        )}
        {brief.status === 'changes_requested' && (
          <div className="rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-xs text-[#93370D]">
            Changes requested: <strong>{brief.change_request_comment}</strong>
          </div>
        )}

        <BriefDocumentView
          sections={brief.sections}
          status={brief.status}
          version={brief.brief_version}
          title={brief.title}
          projectName={brief.project_name}
          approverName={brief.approver_name}
        />

        {brief.status !== 'approved' && brief.status !== 'superseded' && (
          <div className="br-surface rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <span className="text-[11px] br-text-muted inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              Approval applies strictly to version v{brief.brief_version} (not a legal contract).
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" icon={MessageSquareWarning} onClick={() => setChangesOpen(true)}>
                Request changes
              </Button>
              <Button variant="success" icon={CheckCircle2} onClick={() => setApproveOpen(true)}>
                Approve brief v{brief.brief_version}
              </Button>
            </div>
          </div>
        )}
      </main>

      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title={`Approve Brief v${brief.brief_version}`}
        subtitle="Enter your name to confirm you approve this exact brief version."
        footer={
          <>
            <Button variant="secondary" onClick={() => setApproveOpen(false)}>Cancel</Button>
            <Button variant="success" disabled={submitting || approverName.trim().length < 2} onClick={handleApprove}>
              {submitting ? 'Approving...' : 'Confirm approval'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <FormField label="Your full name" required>
            <Input value={approverName} onChange={(e) => setApproverName(e.target.value)} placeholder="e.g., Rohan Kapoor" />
          </FormField>
          <FormField label="Optional note">
            <Textarea rows={2} value={approvalNote} onChange={(e) => setApprovalNote(e.target.value)} />
          </FormField>
        </div>
      </Modal>

      <Modal
        open={changesOpen}
        onClose={() => setChangesOpen(false)}
        title="Request changes"
        subtitle="Explain what needs updating before approval."
        footer={
          <>
            <Button variant="secondary" onClick={() => setChangesOpen(false)}>Cancel</Button>
            <Button disabled={submitting || comment.trim().length < 5} onClick={handleRequestChanges}>
              {submitting ? 'Sending...' : 'Submit request'}
            </Button>
          </>
        }
      >
        <Textarea rows={4} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Describe requested edits..." />
      </Modal>
    </div>
  );
}
