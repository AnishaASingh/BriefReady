import { useState, useEffect, useCallback } from 'react';
import { Mail, MessageCircle, Send, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { notificationService } from '../../api/services';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';
import { FormField, Input, Textarea } from '../ui/FormInput';

const EVENT_LABELS = {
  client_review_invite: 'Client review invitation',
  clarification_request: 'Clarification request',
  brief_approval: 'Project brief approval notification',
  scope_change: 'Scope change notification',
};

const STATUS_BADGE = {
  sent: 'Sent',
  failed: 'Failed',
  not_configured: 'Not configured',
};

export function SendNotificationModal({
  open,
  onClose,
  projectId,
  projectName,
  eventType = 'client_review_invite',
  actionUrl = '',
  defaultEmail = '',
  defaultPhone = '',
  relatedEntityType = null,
  relatedEntityId = null,
}) {
  const [channel, setChannel] = useState('email');
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [providerStatus, setProviderStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const loadMeta = useCallback(async () => {
    if (!projectId) return;
    try {
      const [statusData, logs] = await Promise.all([
        notificationService.getStatus(),
        notificationService.list(projectId, 10),
      ]);
      setProviderStatus(statusData);
      setHistory(logs || []);
    } catch {
      // Non-fatal; status remains null
    }
  }, [projectId]);

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setError('');
    setRecipient(channel === 'email' ? defaultEmail || '' : defaultPhone || '');
    setSubject(`${EVENT_LABELS[eventType] || 'Project Update'} — ${projectName || 'BriefReady'}`);
    setCustomMessage('');
    loadMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, projectId, eventType, projectName]);

  useEffect(() => {
    if (!open) return;
    setRecipient(channel === 'email' ? defaultEmail || '' : defaultPhone || '');
    setResult(null);
    setError('');
  }, [channel, defaultEmail, defaultPhone, open]);

  const activeChan = providerStatus?.[channel] || null;
  const isConfigured = activeChan ? activeChan.configured : false;

  const handleSend = async (e) => {
    e?.preventDefault();
    setError('');
    setResult(null);
    if (!recipient.trim()) {
      setError(
        channel === 'email'
          ? 'Enter a valid client email address.'
          : 'Enter a valid WhatsApp phone number (e.g., +919876543210).'
      );
      return;
    }
    setSending(true);
    try {
      const res = await notificationService.send(projectId, {
        channel,
        event_type: eventType,
        recipient: recipient.trim(),
        subject: channel === 'email' ? subject.trim() || null : null,
        custom_message: customMessage.trim() || null,
        action_url: actionUrl || null,
        related_entity_type: relatedEntityType,
        related_entity_id: relatedEntityId,
      });
      setResult(res);
      await loadMeta();
    } catch (err) {
      setError(err.message || 'Notification request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Notify client via Email or WhatsApp"
      subtitle={EVENT_LABELS[eventType] || 'Send real project update'}
      maxWidth="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            icon={Send}
            disabled={sending}
            onClick={handleSend}
          >
            {sending ? 'Sending...' : channel === 'email' ? 'Send Email' : 'Send WhatsApp'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Channel toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[var(--bg-subtle)] border br-border">
          <button
            type="button"
            onClick={() => setChannel('email')}
            className={`flex items-center justify-center gap-2 rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
              channel === 'email'
                ? 'bg-[var(--bg-surface)] br-text-primary shadow-xs'
                : 'br-text-muted hover:text-[var(--text-primary)]'
            }`}
          >
            <Mail className="h-3.5 w-3.5" /> Email
          </button>
          <button
            type="button"
            onClick={() => setChannel('whatsapp')}
            className={`flex items-center justify-center gap-2 rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
              channel === 'whatsapp'
                ? 'bg-[var(--bg-surface)] br-text-primary shadow-xs'
                : 'br-text-muted hover:text-[var(--text-primary)]'
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
          </button>
        </div>

        {/* Honest provider readiness banner */}
        {providerStatus && (
          <div
            className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              isConfigured
                ? 'border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]'
                : 'border-[#FEDF89] bg-[#FFFAEB] text-[#93370D]'
            }`}
          >
            {isConfigured ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <div className="leading-relaxed">
              {isConfigured ? (
                <>
                  <strong>{channel === 'email' ? 'Email' : 'WhatsApp'} ready</strong> via{' '}
                  <span className="font-mono">{activeChan.provider}</span>. Messages are delivered using backend credentials only.
                </>
              ) : (
                <>
                  <strong>{channel === 'email' ? 'Email' : 'WhatsApp'} not configured</strong> ({activeChan.provider}).
                  Missing env vars: <span className="font-mono">{activeChan.missing_fields.join(', ')}</span>.
                  Sending will record a truthful <span className="font-mono">not_configured</span> log entry — no message is simulated.
                </>
              )}
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-xs text-[#B42318]">
            {error}
          </div>
        )}

        {result && (
          <div
            role="status"
            className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
              result.status === 'sent'
                ? 'border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]'
                : result.status === 'not_configured'
                ? 'border-[#FEDF89] bg-[#FFFAEB] text-[#93370D]'
                : 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
            }`}
          >
            <strong className="capitalize">{result.status.replace('_', ' ')}:</strong> {result.message}
          </div>
        )}

        <form onSubmit={handleSend} className="space-y-3">
          <FormField
            label={channel === 'email' ? 'Recipient email' : 'Recipient WhatsApp number'}
            required
            hint={
              channel === 'whatsapp'
                ? 'Include country code, e.g. +919876543210.'
                : undefined
            }
          >
            <Input
              type={channel === 'email' ? 'email' : 'tel'}
              placeholder={channel === 'email' ? 'client@company.com' : '+919876543210'}
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
            />
          </FormField>

          {channel === 'email' && (
            <FormField label="Subject">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
            </FormField>
          )}

          <FormField label="Message note (optional)">
            <Textarea
              rows={3}
              placeholder="Add a brief note for your client..."
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
            />
          </FormField>

          {actionUrl ? (
            <div className="rounded-lg bg-[var(--bg-subtle)]/70 border br-border px-3 py-2 text-[11px]">
              <span className="br-text-muted block mb-0.5">Included secure link:</span>
              <span className="font-mono br-text-primary break-all">{actionUrl}</span>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[#FEDF89] bg-[#FFFAEB]/60 px-3 py-2 text-[11px] text-[#93370D] leading-relaxed">
              No active public link is currently in browser memory (raw tokens are never stored on the server). You can still send this update now, or close this dialog and click <strong>Regenerate link</strong> first to attach a fresh clickable URL.
            </div>
          )}
        </form>

        {/* Recent delivery log */}
        {history.length > 0 && (
          <div className="pt-3 border-t br-border space-y-2">
            <div className="br-label-eyebrow">Recent notification attempts</div>
            <div className="max-h-36 overflow-y-auto divide-y br-border rounded-lg border br-border">
              {history.map((log) => (
                <div key={log.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <span className="font-semibold br-text-primary capitalize">{log.channel}</span>
                    <span className="br-text-muted"> · {log.recipient}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge label={STATUS_BADGE[log.status] || log.status} dot />
                    <span className="br-text-muted inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3 w-3" />
                      {new Date(log.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
