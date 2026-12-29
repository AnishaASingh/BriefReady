import { useState, useEffect } from 'react';
import { Server, Database, Sun, Moon, RefreshCw, Check, Mail, MessageCircle, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { API_CONFIG } from '../api/axiosClient';
import { notificationService } from '../api/services';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormField, Input } from '../components/ui/FormInput';

export default function SettingsPage() {
  const { theme, toggleTheme, authUser, apiHealth, checkHealth, addToast } = useApp();
  const [checking, setChecking] = useState(false);
  const [notifStatus, setNotifStatus] = useState(null);

  useEffect(() => {
    notificationService
      .getStatus()
      .then(setNotifStatus)
      .catch(() => setNotifStatus(null));
  }, []);

  const handleCheck = async () => {
    setChecking(true);
    try {
      const data = await checkHealth();
      if (data.status === 'ok') {
        addToast('Backend API and MySQL database are connected.', 'success');
      } else {
        addToast(`API: ${data.status} · Database: ${data.database}`, 'warning');
      }
    } finally {
      setChecking(false);
    }
  };

  const isConnected = apiHealth?.status === 'ok' && apiHealth?.database === 'connected';

  return (
    <div className="max-w-3xl space-y-6">
      <header className="pb-5 border-b br-border">
        <div className="br-label-eyebrow">Account &amp; System</div>
        <h1 className="br-editorial-heading text-4xl br-text-primary mt-1">Settings</h1>
        <p className="text-sm br-text-muted mt-1">
          Workspace appearance, account profile, notification integrations, and live service connectivity.
        </p>
      </header>

      {authUser?.is_demo && (
        <div className="rounded-xl border border-[var(--brand-soft-border)] bg-[var(--brand-soft)]/55 px-4 py-3 text-xs text-[var(--brand-text)] flex items-start gap-2.5">
          <Shield className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Isolated Demo Workspace.</strong> You are signed in with the dedicated judge evaluation account. Your data is completely separated from private user accounts.
          </span>
        </div>
      )}

      <Card>
        <CardHeader title="Appearance" subtitle="Choose between the default warm light theme and dark mode" />
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm br-text-secondary">
            Active theme: <strong className="br-text-primary capitalize">{theme}</strong>
          </span>
          <Button variant="secondary" icon={theme === 'light' ? Moon : Sun} onClick={toggleTheme}>
            Switch to {theme === 'light' ? 'dark' : 'light'} mode
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Account profile"
          subtitle="Loaded from your authenticated BriefReady session"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="Full name">
            <Input value={authUser?.full_name || ''} readOnly />
          </FormField>
          <FormField label="Email address">
            <Input value={authUser?.email || ''} readOnly />
          </FormField>
          <FormField label="Role">
            <Input value={authUser?.role || ''} readOnly />
          </FormField>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Email & WhatsApp integrations"
          subtitle="Backend-only credentials — no API keys are exposed in the browser"
        />
        {!notifStatus ? (
          <p className="text-xs br-text-muted">Checking notification provider status...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border br-border p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold br-text-primary inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[var(--brand-primary)]" /> Email ({notifStatus.email.provider})
                </span>
                <StatusBadge label={notifStatus.email.configured ? 'Connected' : 'Not Configured'} dot />
              </div>
              {!notifStatus.email.configured && (
                <p className="text-[11px] br-text-muted">
                  Missing: <span className="font-mono">{notifStatus.email.missing_fields.join(', ')}</span>
                </p>
              )}
            </div>
            <div className="rounded-lg border br-border p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold br-text-primary inline-flex items-center gap-1.5">
                  <MessageCircle className="h-3.5 w-3.5 text-[var(--brand-primary)]" /> WhatsApp ({notifStatus.whatsapp.provider})
                </span>
                <StatusBadge label={notifStatus.whatsapp.configured ? 'Connected' : 'Not Configured'} dot />
              </div>
              {!notifStatus.whatsapp.configured && (
                <p className="text-[11px] br-text-muted">
                  Missing: <span className="font-mono">{notifStatus.whatsapp.missing_fields.join(', ')}</span>
                </p>
              )}
            </div>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Service connectivity"
          subtitle="Live check against the FastAPI backend health endpoint"
          action={
            <Button size="sm" variant="secondary" icon={RefreshCw} disabled={checking} onClick={handleCheck}>
              {checking ? 'Checking...' : 'Check status'}
            </Button>
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          <div className="rounded-lg border br-border p-3.5 flex items-start gap-3">
            <Server className="h-4.5 w-4.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-semibold br-text-primary">API endpoint</div>
              <div className="text-[11px] font-mono br-text-muted mt-0.5 break-all">{API_CONFIG.baseURL}</div>
            </div>
          </div>
          <div className="rounded-lg border br-border p-3.5 flex items-start gap-3">
            <Database className="h-4.5 w-4.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold br-text-primary">Database</div>
              <div className="text-[11px] br-text-muted mt-0.5">MySQL 8.0</div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <StatusBadge label={isConnected ? 'Connected' : 'Unavailable'} dot />
          <span className="br-text-secondary">
            API status: <strong>{apiHealth?.status || 'unknown'}</strong> · Database:{' '}
            <strong>{apiHealth?.database || 'unknown'}</strong>
          </span>
        </div>
      </Card>

      <Card>
        <CardHeader title="Product integrity commitments" subtitle="Enforced across all modules" />
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs br-text-secondary">
          {[
            'Original client requests remain read-only',
            'Confirmed requirements require verbatim evidence',
            'Missing information stays distinct from exclusions',
            'No fabricated stats, prices, or mock activities',
            'Per-user ownership enforced server-side',
            'Honest notification & estimation status labels',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
