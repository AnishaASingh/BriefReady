import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import {
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Activity,
  FileText,
  Printer,
  Download,
  ShieldCheck,
  Clock,
  FolderKanban,
  ArrowRight,
  Info,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { monitoringService } from '../api/services';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Select } from '../components/ui/FormInput';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';
import { AnimatedPanel } from '../components/ui/MotionPrimitives';

const REPORT_TYPES = [
  { id: 'clarity', label: 'Project Clarity Report', desc: 'Requirements, ambiguity, missing info, and validation findings.' },
  { id: 'scope_approval', label: 'Scope & Approval Report', desc: 'Approved baseline, exclusions, assumptions, and scope changes.' },
  { id: 'risk_readiness', label: 'Risk & Readiness Report', desc: 'Risk scores, unresolved high-priority risks, and readiness rubric.' },
  { id: 'activity', label: 'Project Activity Report', desc: 'Chronological audit timeline, client decisions, and approvals.' },
];

const CRITERION_LABELS = {
  met: 'Met',
  partial: 'Partial',
  unmet: 'Unmet',
  missing_data: 'Missing data',
};

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapePrintHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPrintableReportHtml(report) {
  const s = report.sections || {};
  let body = '';

  if (report.report_type === 'clarity') {
    const reqRows = (s.confirmed_requirements || [])
      .map((r) => `<tr><td>Confirmed</td><td>${escapePrintHtml(r.title)}</td><td>${escapePrintHtml(r.category)}</td><td>${escapePrintHtml(r.source_phrase || '—')}</td></tr>`)
      .concat(
        (s.unresolved_requirements || []).map(
          (r) => `<tr><td>${escapePrintHtml(r.classification)}</td><td>${escapePrintHtml(r.title)}</td><td>${escapePrintHtml(r.review_status)}</td><td>${escapePrintHtml(r.reason)}</td></tr>`
        )
      )
      .join('');
    body = `
      <section><h2>Original Client Request (Verbatim)</h2><div class="quote">${escapePrintHtml(s.original_request)}</div></section>
      <section><h2>Requirements Summary</h2>
        <table><thead><tr><th>Status</th><th>Requirement</th><th>Category / Review</th><th>Evidence / Reason</th></tr></thead>
        <tbody>${reqRows || '<tr><td colspan="4">No requirements extracted yet.</td></tr>'}</tbody></table>
      </section>
      <section><h2>Missing Information (${(s.missing_information || []).length})</h2>
        <ul>${(s.missing_information || []).map((m) => `<li><strong>${escapePrintHtml(m.title)}</strong> (${escapePrintHtml(m.priority)}, ${escapePrintHtml(m.status)}): ${escapePrintHtml(m.suggested_question)}</li>`).join('') || '<li>None recorded.</li>'}</ul>
      </section>`;
  } else if (report.report_type === 'scope_approval') {
    body = `
      <section><h2>Approved Baseline</h2>
        <p>${s.approved_baseline_version ? `Version <strong>v${s.approved_baseline_version}</strong>` : 'No approved brief baseline yet.'}</p>
        <h3>Approved Scope</h3>
        <ul>${(s.approved_scope || []).map((r) => `<li><strong>${escapePrintHtml(r.title)}</strong></li>`).join('') || '<li>None recorded.</li>'}</ul>
        <h3>Explicit Exclusions</h3>
        <ul>${(s.explicit_exclusions || []).map((r) => `<li><strong>${escapePrintHtml(r.title)}</strong> — ${escapePrintHtml(r.description)}</li>`).join('') || '<li>No explicit exclusions recorded.</li>'}</ul>
        <h3>Assumptions</h3>
        <ul>${(s.assumptions || []).map((r) => `<li><strong>${escapePrintHtml(r.title)}</strong> (${escapePrintHtml(r.status)})</li>`).join('') || '<li>No assumptions recorded.</li>'}</ul>
      </section>
      <section><h2>Scope Change History (${(s.scope_change_history || []).length})</h2>
        <table><thead><tr><th>Code</th><th>Title</th><th>Status</th><th>Baseline</th><th>Approver</th><th>Estimate</th></tr></thead>
        <tbody>${(s.scope_change_history || []).map((c) => `<tr><td>${escapePrintHtml(c.change_code)}</td><td>${escapePrintHtml(c.title)}</td><td>${escapePrintHtml(c.status)}</td><td>${c.baseline_brief_version ? `v${c.baseline_brief_version}` : '—'}</td><td>${escapePrintHtml(c.client_approver_name || '—')}</td><td>${c.total_estimate != null ? escapePrintHtml(`${c.currency || ''} ${c.total_estimate}`) : '—'}</td></tr>`).join('') || '<tr><td colspan="6">No scope changes recorded.</td></tr>'}</tbody></table>
      </section>`;
  } else if (report.report_type === 'risk_readiness') {
    const rd = s.readiness || {};
    body = `
      <section><h2>Project-Definition Readiness: ${escapePrintHtml(rd.score)}/100 — ${escapePrintHtml(rd.level)}</h2>
        <p class="muted">${escapePrintHtml(rd.disclaimer)}</p>
        <table><thead><tr><th>Criterion</th><th>Score</th><th>Status</th><th>Reason</th></tr></thead>
        <tbody>${(rd.criteria || []).map((c) => `<tr><td>${escapePrintHtml(c.label)}</td><td>${c.earned}/${c.weight}</td><td>${escapePrintHtml(c.status)}</td><td>${escapePrintHtml(c.reason)}</td></tr>`).join('')}</tbody></table>
      </section>
      <section><h2>Tracked Risks (${(s.all_risks || []).length})</h2>
        <table><thead><tr><th>Risk</th><th>Category</th><th>I×U×D</th><th>Score</th><th>Severity</th><th>Status</th></tr></thead>
        <tbody>${(s.all_risks || []).map((r) => `<tr><td>${escapePrintHtml(r.title)}</td><td>${escapePrintHtml(r.category)}</td><td>${r.impact}×${r.uncertainty}×${r.dependency}</td><td>${r.priority_score}/125</td><td>${escapePrintHtml(r.severity)}</td><td>${escapePrintHtml(r.status)}</td></tr>`).join('') || '<tr><td colspan="6">No risks recorded yet.</td></tr>'}</tbody></table>
      </section>`;
  } else {
    body = `
      <section><h2>Chronological Activity (${(s.events || []).length})</h2>
        <table><thead><tr><th>Timestamp</th><th>Module</th><th>Actor</th><th>Description</th></tr></thead>
        <tbody>${(s.events || []).map((e) => `<tr><td>${escapePrintHtml(formatDateTime(e.timestamp))}</td><td>${escapePrintHtml(e.module)}</td><td>${escapePrintHtml(e.actor_type)}</td><td>${escapePrintHtml(e.description)}</td></tr>`).join('') || '<tr><td colspan="4">No events recorded.</td></tr>'}</tbody></table>
      </section>`;
  }

  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapePrintHtml(report.title)} — ${escapePrintHtml(report.project_name)}</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;color:#141418;max-width:920px;margin:32px auto;padding:0 24px;line-height:1.5;font-size:13px;}
    header{border-bottom:2px solid #141418;padding-bottom:16px;margin-bottom:24px;}
    .eyebrow{text-transform:uppercase;letter-spacing:.08em;font-size:11px;color:#3730A3;font-weight:700;}
    h1{margin:6px 0 4px;font-size:26px;}
    h2{margin:24px 0 10px;font-size:16px;border-bottom:1px solid #e5e7eb;padding-bottom:6px;}
    h3{margin:14px 0 6px;font-size:13px;}
    .meta,.muted{color:#5a6270;font-size:12px;}
    .quote{background:#faf9f6;border-left:3px solid #3730A3;padding:12px 16px;white-space:pre-wrap;}
    table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12px;}
    th,td{border:1px solid #e2e4e9;padding:8px 10px;text-align:left;vertical-align:top;}
    th{background:#f4f2ee;font-weight:600;}
    footer{margin-top:32px;padding-top:12px;border-top:1px solid #e5e7eb;font-size:11px;color:#5a6270;}
    @media print{body{margin:0;padding:16px;}}
  </style></head><body>
  <header>
    <div class="eyebrow">BriefReady · ${escapePrintHtml(report.project_code)}</div>
    <h1>${escapePrintHtml(report.title)}</h1>
    <div class="meta">Project: <strong>${escapePrintHtml(report.project_name)}</strong> · Client: ${escapePrintHtml(report.client_name || 'Not specified')} · Status: ${escapePrintHtml(report.project_status)} · Generated: ${escapePrintHtml(formatDateTime(report.generated_at))}</div>
  </header>
  ${body}
  <footer>${escapePrintHtml(report.disclaimer)}</footer>
  </body></html>`;
}

export default function ProjectMonitoringPage({ embeddedProjectId = null, embeddedProject = null }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { projects, activeProjectId, setActiveProjectId } = useApp();

  const resolvedProjectId =
    embeddedProjectId ??
    (searchParams.get('project') ? Number(searchParams.get('project')) : null) ??
    activeProjectId ??
    projects[0]?.id ??
    null;

  const [section, setSection] = useState('dashboard'); // dashboard | activity | reports
  const [monitoring, setMonitoring] = useState(null);
  const [activity, setActivity] = useState([]);
  const [reportType, setReportType] = useState('clarity');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState('');

  const loadMonitoring = useCallback(async () => {
    if (!resolvedProjectId) return;
    setLoading(true);
    setError('');
    try {
      const [mon, act] = await Promise.all([
        monitoringService.getOverview(resolvedProjectId),
        monitoringService.getActivity(resolvedProjectId, 100),
      ]);
      setMonitoring(mon);
      setActivity(act || []);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not load project monitoring data.');
    } finally {
      setLoading(false);
    }
  }, [resolvedProjectId]);

  const loadReport = useCallback(async (type) => {
    if (!resolvedProjectId) return;
    setReportLoading(true);
    setError('');
    try {
      setReportData(await monitoringService.getReport(resolvedProjectId, type));
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Could not load report.');
    } finally {
      setReportLoading(false);
    }
  }, [resolvedProjectId]);

  useEffect(() => {
    if (!embeddedProjectId && resolvedProjectId) {
      setActiveProjectId(resolvedProjectId);
    }
    loadMonitoring();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedProjectId]);

  useEffect(() => {
    if (section === 'reports' && resolvedProjectId) {
      loadReport(reportType);
    }
  }, [section, reportType, resolvedProjectId, loadReport]);

  const handlePrintReport = () => {
    if (!reportData) return;
    const html = buildPrintableReportHtml(reportData);
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (!win) {
      window.print();
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  const handleDownloadCsv = async () => {
    if (!resolvedProjectId) return;
    try {
      const { blob, filename } = await monitoringService.exportCsv(resolvedProjectId, reportType);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'CSV export failed.');
    }
  };

  if (!embeddedProjectId && projects.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No projects yet"
        description="Create your first project to monitor requirement clarity, decisions, approvals, risks, and reports."
        actionLabel="Create project"
        onAction={() => navigate('/projects/new')}
      />
    );
  }

  const ov = monitoring?.overview;
  const rh = monitoring?.requirement_health;
  const ds = monitoring?.decision_status;
  const ba = monitoring?.brief_approval;
  const sc = monitoring?.scope_changes;
  const rk = monitoring?.risk_overview;
  const rd = monitoring?.readiness;

  const reqChartData = rh?.has_analysis
    ? [
        { name: 'Confirmed', value: rh.confirmed_requirements, color: '#12B76A' },
        { name: 'Unclear', value: rh.unclear_requirements, color: '#F79009' },
        { name: 'Missing', value: rh.missing_requirements, color: '#F04438' },
        { name: 'Review', value: rh.review_requirements, color: '#3730A3' },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      {!embeddedProjectId ? (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b br-border">
          <div className="space-y-1">
            <div className="br-label-eyebrow">Module 08 · Project Monitoring &amp; Reports</div>
            <h1 className="br-editorial-heading text-4xl br-text-primary leading-tight">
              Monitoring &amp; Reports
            </h1>
            <p className="text-xs br-text-secondary max-w-2xl">
              Live project-level aggregation across requirements, decisions, briefs, scope changes, risks, and audit logs. Zero invented progress metrics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Select
              value={resolvedProjectId || ''}
              onChange={(e) => setActiveProjectId(Number(e.target.value))}
              className="w-60"
              aria-label="Select project"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_name} ({p.project_code})
                </option>
              ))}
            </Select>
            <Button variant="secondary" icon={RefreshCw} onClick={loadMonitoring} disabled={loading}>
              Refresh
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="br-label-eyebrow">Module 08 · Monitoring, Activity &amp; Reports</div>
            <p className="text-xs br-text-secondary mt-0.5">
              Aggregated strictly from saved database records for {embeddedProject?.project_name}.
            </p>
          </div>
          <Button size="sm" variant="secondary" icon={RefreshCw} onClick={loadMonitoring} disabled={loading}>
            Refresh
          </Button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-2.5 text-xs text-[#B42318] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Section tabs */}
      <nav className="flex items-center gap-1 border-b br-border overflow-x-auto">
        {[
          { id: 'dashboard', label: 'Monitoring Dashboard', icon: BarChart3 },
          { id: 'activity', label: `Activity Timeline (${activity.length})`, icon: Activity },
          { id: 'reports', label: 'Reports & Export', icon: FileText },
        ].map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-[var(--brand-primary)] br-text-primary'
                  : 'border-transparent br-text-secondary hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {loading && !monitoring ? (
        <LoadingState label="Aggregating project records..." />
      ) : !monitoring ? (
        <ErrorState title="Monitoring unavailable" message={error || 'Unable to load project metrics.'} onRetry={loadMonitoring} />
      ) : (
        <AnimatedPanel activeKey={section} className="space-y-6">
          {/* === TAB 1: MONITORING DASHBOARD === */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              {/* A. Project Overview Strip */}
              <Card className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <div>
                  <div className="br-label-eyebrow">Project</div>
                  <div className="text-xs font-semibold br-text-primary mt-1">{ov.project_name}</div>
                  <div className="text-[11px] font-mono br-text-muted">{ov.project_code}</div>
                </div>
                <div>
                  <div className="br-label-eyebrow">Client</div>
                  <div className="text-xs font-medium br-text-primary mt-1">{ov.client_name || 'Not specified'}</div>
                </div>
                <div>
                  <div className="br-label-eyebrow">Status</div>
                  <div className="mt-1"><StatusBadge label={ov.status} dot /></div>
                </div>
                <div>
                  <div className="br-label-eyebrow">Approved Brief</div>
                  <div className="text-xs font-mono font-semibold br-text-primary mt-1">
                    {ov.latest_approved_brief_version ? `v${ov.latest_approved_brief_version}` : 'None yet'}
                  </div>
                </div>
                <div>
                  <div className="br-label-eyebrow">Created</div>
                  <div className="text-xs br-text-secondary mt-1">{formatDate(ov.created_at)}</div>
                </div>
                <div>
                  <div className="br-label-eyebrow">Last Activity</div>
                  <div className="text-xs br-text-secondary mt-1">{formatDate(ov.last_activity_at)}</div>
                </div>
              </Card>

              {/* Transparent Project-Definition Readiness Card */}
              <Card className="space-y-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)]" />
                      <span className="br-label-eyebrow">Project-Definition Readiness Indicator</span>
                      <StatusBadge label={rd.level} dot />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-mono font-semibold br-text-primary tabular-nums">
                        {rd.score}
                      </span>
                      <span className="text-sm br-text-muted font-mono">/ 100</span>
                    </div>
                    <p className="text-[11px] br-text-muted max-w-2xl flex items-start gap-1.5">
                      <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{rd.disclaimer}</span>
                    </p>
                  </div>
                  <div className="w-full md:w-64 shrink-0 pt-1">
                    <ProgressBar
                      value={rd.score}
                      size="md"
                      tone={rd.score >= 85 && !rd.capped_by_guardrail ? 'emerald' : rd.score >= 65 ? 'indigo' : 'amber'}
                    />
                    {rd.capped_by_guardrail && (
                      <p className="text-[11px] text-[#B54708] mt-2 leading-snug">
                        {rd.guardrail_note}
                      </p>
                    )}
                  </div>
                </div>

                {/* Rubric breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t br-border">
                  {rd.criteria.map((c) => (
                    <div key={c.key} className="rounded-lg border br-border bg-[var(--bg-subtle)]/40 p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold br-text-primary">{c.label}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] font-mono br-text-secondary">{c.earned}/{c.weight}</span>
                          <StatusBadge label={CRITERION_LABELS[c.status] || c.status} />
                        </div>
                      </div>
                      <p className="text-[11px] br-text-secondary leading-snug">{c.reason}</p>
                    </div>
                  ))}
                </div>

                {rd.outstanding_actions.length > 0 && (
                  <div className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB]/60 p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-[#93370D]">Actions needed to improve readiness</div>
                    <ul className="list-disc pl-5 space-y-1 text-xs text-[#93370D]">
                      {rd.outstanding_actions.map((act, i) => (
                        <li key={i}>{act}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>

              {/* B. Requirement Health + C. Client Decision Status */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card className="space-y-4">
                  <CardHeader
                    title="Requirement health"
                    subtitle={
                      rh.has_analysis
                        ? `Latest saved analysis v${rh.latest_analysis_version} · ${rh.total_requirements} total requirement(s)`
                        : 'No requirement analysis saved yet'
                    }
                    action={
                      <Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => navigate(`/projects/${resolvedProjectId}?tab=requirements`)}>
                        Open
                      </Button>
                    }
                  />
                  {rh.has_analysis ? (
                    <>
                      <div className="h-[180px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={reqChartData} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                            <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                              {reqChartData.map((entry) => (
                                <Cell key={entry.name} fill={entry.color} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                        {[
                          ['Confirmed', rh.confirmed_requirements],
                          ['Unclear', rh.unclear_requirements],
                          ['Missing info items', rh.missing_information_items],
                          ['Needs review', rh.review_requirements],
                          ['Pending FL review', rh.pending_freelancer_review],
                          ['Open critical missing', rh.open_critical_missing],
                        ].map(([lbl, val]) => (
                          <div key={lbl} className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-2.5">
                            <div className="text-[11px] br-text-muted">{lbl}</div>
                            <div className="text-base font-mono font-semibold br-text-primary mt-0.5 tabular-nums">{val}</div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs br-text-muted py-6">
                      Run Requirement Intelligence to see confirmed, unclear, missing, and review counts.
                    </p>
                  )}
                </Card>

                <Card className="space-y-4">
                  <CardHeader
                    title="Client decision status"
                    subtitle={`${ds.submitted_reviews} submitted · ${ds.published_reviews} published review(s)`}
                    action={
                      <Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => navigate(`/projects/${resolvedProjectId}?tab=decisions`)}>
                        Open
                      </Button>
                    }
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    {[
                      ['Total decisions', ds.total_decisions],
                      ['Pending', ds.pending_decisions],
                      ['Accepted', ds.accepted_decisions],
                      ['Changed', ds.changed_decisions],
                      ['Deferred', ds.deferred_decisions],
                      ['Submitted reviews', ds.submitted_reviews],
                    ].map(([lbl, val]) => (
                      <div key={lbl} className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                        <div className="text-[11px] br-text-muted">{lbl}</div>
                        <div className="text-lg font-mono font-semibold br-text-primary mt-0.5 tabular-nums">{val}</div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* D. Brief Approval + E. Scope Changes */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card className="space-y-4">
                  <CardHeader
                    title="Brief approval status"
                    subtitle={
                      ba.latest_approved_version
                        ? `Baseline v${ba.latest_approved_version} approved${ba.latest_approved_by ? ` by ${ba.latest_approved_by}` : ''}`
                        : 'No approved brief baseline yet'
                    }
                    action={
                      <Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => navigate(`/projects/${resolvedProjectId}?tab=brief`)}>
                        Open
                      </Button>
                    }
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    {[
                      ['Draft', ba.draft_versions],
                      ['Published', ba.published_versions],
                      ['Approved', ba.approved_versions],
                      ['Superseded', ba.superseded_versions],
                    ].map(([lbl, val]) => (
                      <div key={lbl} className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                        <div className="text-[11px] br-text-muted">{lbl}</div>
                        <div className="text-lg font-mono font-semibold br-text-primary mt-0.5 tabular-nums">{val}</div>
                      </div>
                    ))}
                  </div>
                  {ba.pending_client_approval && (
                    <div className="text-xs text-[#B54708] bg-[#FFFAEB] border border-[#FEDF89] rounded-lg px-3 py-2">
                      A published brief is currently awaiting client approval.
                    </div>
                  )}
                </Card>

                <Card className="space-y-4">
                  <CardHeader
                    title="Scope change overview"
                    subtitle={`${sc.total_requests} total scope change request(s)`}
                    action={
                      <Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => navigate(`/projects/${resolvedProjectId}?tab=scope`)}>
                        Open
                      </Button>
                    }
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    {[
                      ['Pending FL review', sc.pending_freelancer_review],
                      ['Awaiting client', sc.awaiting_client_decision],
                      ['Fully approved', sc.fully_approved],
                      ['Partially approved', sc.partially_approved],
                      ['Rejected', sc.rejected],
                      ['Clarification req.', sc.clarification_requested],
                    ].map(([lbl, val]) => (
                      <div key={lbl} className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                        <div className="text-[11px] br-text-muted">{lbl}</div>
                        <div className="text-lg font-mono font-semibold br-text-primary mt-0.5 tabular-nums">{val}</div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* F. Risk Overview (Task 6 formula P = I × U × D) */}
              <Card className="space-y-4">
                <CardHeader
                  title="Risk overview"
                  subtitle="Uses Task 6 prioritisation heuristic (P = Impact × Uncertainty × Dependency, max 125)."
                  action={
                    <Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => navigate(`/projects/${resolvedProjectId}?tab=understanding`)}>
                      Open Risk Radar
                    </Button>
                  }
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  {[
                    ['Active risks', rk.total_active_risks],
                    ['High / Critical', rk.high_priority_total],
                    ['Medium', rk.medium_priority_risks],
                    ['Low', rk.low_priority_risks],
                  ].map(([lbl, val]) => (
                    <div key={lbl} className="rounded-lg bg-[var(--bg-subtle)]/50 border br-border p-3">
                      <div className="text-[11px] br-text-muted">{lbl}</div>
                      <div className="text-lg font-mono font-semibold br-text-primary mt-0.5 tabular-nums">{val}</div>
                    </div>
                  ))}
                </div>
                {rk.highest_unresolved_risks.length > 0 && (
                  <div className="divide-y br-border pt-1">
                    {rk.highest_unresolved_risks.map((item) => (
                      <div key={item.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold br-text-primary">{item.title}</span>
                          <span className="br-text-muted ml-2">
                            {item.impact}×{item.uncertainty}×{item.dependency} ={' '}
                            <strong className="font-mono">{item.priority_score}/125</strong>
                          </span>
                        </div>
                        <StatusBadge label={item.severity.charAt(0).toUpperCase() + item.severity.slice(1)} dot />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* === TAB 2: ACTIVITY TIMELINE === */}
          {section === 'activity' && (
            <Card className="space-y-4">
              <CardHeader
                title="Chronological activity timeline"
                subtitle="Deduplicated events compiled directly from saved project records and audit tables. Zero fabricated history."
              />
              {activity.length === 0 ? (
                <p className="text-xs br-text-muted py-6">No historical events recorded yet.</p>
              ) : (
                <div className="divide-y br-border">
                  {activity.map((ev) => (
                    <div key={ev.event_key} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Clock className="h-3.5 w-3.5 br-text-muted mt-0.5 shrink-0" />
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold br-text-primary">{ev.module}</span>
                            <span className="text-[11px] br-text-muted capitalize">({ev.actor_type})</span>
                          </div>
                          <p className="br-text-secondary">{ev.description}</p>
                        </div>
                      </div>
                      <span className="text-[11px] br-text-muted tabular-nums shrink-0">
                        {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* === TAB 3: REPORTS & EXPORT === */}
          {section === 'reports' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {REPORT_TYPES.map((rt) => {
                  const active = reportType === rt.id;
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => setReportType(rt.id)}
                      className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--brand-primary)] bg-[var(--bg-surface)] shadow-xs'
                          : 'br-border bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="text-xs font-semibold br-text-primary">{rt.label}</div>
                      <p className="text-[11px] br-text-muted mt-1 leading-snug">{rt.desc}</p>
                    </button>
                  );
                })}
              </div>

              {reportLoading || !reportData ? (
                <LoadingState label="Generating report from saved records..." />
              ) : (
                <Card className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b br-border">
                    <div>
                      <div className="br-label-eyebrow">BriefReady · {reportData.project_code}</div>
                      <h2 className="br-editorial-heading text-3xl br-text-primary mt-1">{reportData.title}</h2>
                      <p className="text-xs br-text-muted mt-1">
                        {reportData.project_name} · Client: {reportData.client_name || 'Not specified'} · Generated {formatDateTime(reportData.generated_at)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button size="sm" variant="secondary" icon={Download} onClick={handleDownloadCsv}>
                        Download CSV
                      </Button>
                      <Button size="sm" icon={Printer} onClick={handlePrintReport}>
                        Print / Save PDF
                      </Button>
                    </div>
                  </div>

                  {/* Report-specific body */}
                  {reportType === 'clarity' && (
                    <div className="space-y-4 text-xs">
                      <div className="rounded-lg border-l-[3px] border-l-[var(--brand-primary)] bg-[var(--bg-subtle)]/50 p-3.5 whitespace-pre-wrap">
                        <div className="br-label-eyebrow mb-1">Original client request</div>
                        {reportData.sections.original_request}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <h3 className="br-label-eyebrow mb-2">Confirmed ({reportData.sections.confirmed_requirements.length})</h3>
                          {reportData.sections.confirmed_requirements.length === 0 ? (
                            <p className="br-text-muted">None recorded.</p>
                          ) : (
                            <ul className="space-y-1.5">
                              {reportData.sections.confirmed_requirements.map((r, i) => (
                                <li key={i} className="rounded-lg border br-border p-2.5">
                                  <div className="font-semibold br-text-primary">{r.title}</div>
                                  <div className="br-text-muted mt-0.5">{r.source_phrase || 'No phrase stored'}</div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div>
                          <h3 className="br-label-eyebrow mb-2">Unresolved ({reportData.sections.unresolved_requirements.length})</h3>
                          {reportData.sections.unresolved_requirements.length === 0 ? (
                            <p className="br-text-muted">None recorded.</p>
                          ) : (
                            <ul className="space-y-1.5">
                              {reportData.sections.unresolved_requirements.map((r, i) => (
                                <li key={i} className="rounded-lg border br-border p-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold br-text-primary">{r.title}</span>
                                    <StatusBadge label={r.classification.charAt(0).toUpperCase() + r.classification.slice(1)} />
                                  </div>
                                  <div className="br-text-muted mt-0.5">{r.reason}</div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {reportType === 'scope_approval' && (
                    <div className="space-y-4 text-xs">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="rounded-lg border br-border p-3 bg-[var(--bg-subtle)]/40">
                          <div className="br-text-muted">Approved baseline</div>
                          <div className="text-base font-mono font-semibold br-text-primary mt-0.5">
                            {reportData.sections.approved_baseline_version ? `v${reportData.sections.approved_baseline_version}` : 'None yet'}
                          </div>
                        </div>
                        <div className="rounded-lg border br-border p-3 bg-[var(--bg-subtle)]/40">
                          <div className="br-text-muted">Explicit exclusions</div>
                          <div className="text-base font-mono font-semibold br-text-primary mt-0.5">{reportData.sections.explicit_exclusions.length}</div>
                        </div>
                        <div className="rounded-lg border br-border p-3 bg-[var(--bg-subtle)]/40">
                          <div className="br-text-muted">Assumptions</div>
                          <div className="text-base font-mono font-semibold br-text-primary mt-0.5">{reportData.sections.assumptions.length}</div>
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b br-border br-text-muted">
                              <th className="py-2 pr-3 font-medium">Code</th>
                              <th className="py-2 pr-3 font-medium">Title</th>
                              <th className="py-2 pr-3 font-medium">Status</th>
                              <th className="py-2 pr-3 font-medium">Baseline</th>
                              <th className="py-2 font-medium">Approver</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y br-border">
                            {reportData.sections.scope_change_history.length === 0 ? (
                              <tr><td colSpan={5} className="py-4 br-text-muted">No scope changes recorded.</td></tr>
                            ) : (
                              reportData.sections.scope_change_history.map((c) => (
                                <tr key={c.change_code}>
                                  <td className="py-2 pr-3 font-mono">{c.change_code}</td>
                                  <td className="py-2 pr-3 font-medium br-text-primary">{c.title}</td>
                                  <td className="py-2 pr-3"><StatusBadge label={c.status.replace(/_/g, ' ').replace(/^\w/, (ch) => ch.toUpperCase())} /></td>
                                  <td className="py-2 pr-3 font-mono">{c.baseline_brief_version ? `v${c.baseline_brief_version}` : '—'}</td>
                                  <td className="py-2">{c.client_approver_name || '—'}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {reportType === 'risk_readiness' && (
                    <div className="space-y-4 text-xs">
                      <div className="rounded-lg border br-border bg-[var(--bg-subtle)]/50 p-3.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="br-text-muted">Definition readiness score</div>
                          <div className="text-xl font-mono font-semibold br-text-primary">
                            {reportData.sections.readiness.score}/100 — {reportData.sections.readiness.level}
                          </div>
                        </div>
                        <StatusBadge label={reportData.sections.readiness.level} dot />
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b br-border br-text-muted">
                              <th className="py-2 pr-3 font-medium">Risk</th>
                              <th className="py-2 pr-3 font-medium">I×U×D</th>
                              <th className="py-2 pr-3 font-medium">Score</th>
                              <th className="py-2 pr-3 font-medium">Severity</th>
                              <th className="py-2 font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y br-border">
                            {reportData.sections.all_risks.length === 0 ? (
                              <tr><td colSpan={5} className="py-4 br-text-muted">No risks recorded yet.</td></tr>
                            ) : (
                              reportData.sections.all_risks.map((r, i) => (
                                <tr key={i}>
                                  <td className="py-2 pr-3 font-medium br-text-primary">{r.title}</td>
                                  <td className="py-2 pr-3 font-mono">{r.impact}×{r.uncertainty}×{r.dependency}</td>
                                  <td className="py-2 pr-3 font-mono">{r.priority_score}/125</td>
                                  <td className="py-2 pr-3"><StatusBadge label={r.severity.charAt(0).toUpperCase() + r.severity.slice(1)} /></td>
                                  <td className="py-2 capitalize">{r.status}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {reportType === 'activity' && (
                    <div className="divide-y br-border text-xs">
                      {reportData.sections.events.length === 0 ? (
                        <p className="py-4 br-text-muted">No activity events recorded.</p>
                      ) : (
                        reportData.sections.events.map((e) => (
                          <div key={e.event_key} className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                            <div>
                              <strong className="br-text-primary">{e.module}</strong> — {e.description}
                            </div>
                            <span className="br-text-muted tabular-nums shrink-0">{formatDateTime(e.timestamp)}</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  <div className="pt-3 border-t br-border text-[11px] br-text-muted flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--brand-primary)] shrink-0" />
                    <span>{reportData.disclaimer}</span>
                  </div>
                </Card>
              )}
            </div>
          )}
        </AnimatedPanel>
      )}
    </div>
  );
}
