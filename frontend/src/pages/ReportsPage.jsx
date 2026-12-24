import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Activity, CheckCircle2, Clock3, FileCheck2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CLARITY_TREND_SAMPLE } from '../data/sampleData';
import { PageHeader, PreviewBanner } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { ProgressBar } from '../components/ui/ProgressBar';
import { StatusBadge } from '../components/ui/StatusBadge';

export default function ReportsPage() {
  const navigate = useNavigate();
  const { previewProjects, projects, setActivePreviewProjectId } = useApp();

  const totalPendingChanges = previewProjects.reduce((s, p) => s + (p.pendingScopeChangesCount || 0), 0);
  const totalApprovals = previewProjects.reduce((s, p) => s + (p.pendingApprovalsCount || 0), 0);
  const totalCritical = previewProjects.reduce((s, p) => s + (p.criticalDecisionsCount || 0), 0);
  const realCompletedCount = projects.filter((p) => p.status === 'Completed').length;

  const previewTimeline = previewProjects
    .flatMap((p) => (p.timeline || []).map((t) => ({ ...t, projectName: p.name, projectId: p.id })))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 6);

  return (
    <div className="space-y-5">
      <PreviewBanner text="Analytics charts below use sample preview data while requirement, decision, and scope-change tables are implemented. Completed Projects count reflects live MySQL records." />
      <PageHeader
        title="Monitoring & Reports"
        subtitle="Track clarity progress, pending approvals, scope change load, and workspace trends."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Pending Approvals', value: totalApprovals, icon: FileCheck2, tone: 'text-violet-600 bg-violet-50', badge: 'Preview Data' },
          { label: 'Critical Decisions', value: totalCritical, icon: AlertCircle, tone: 'text-rose-600 bg-rose-50', badge: 'Preview Data' },
          { label: 'Pending Scope Changes', value: totalPendingChanges, icon: Clock3, tone: 'text-amber-600 bg-amber-50', badge: 'Preview Data' },
          { label: 'Completed Projects', value: realCompletedCount, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50', badge: 'Completed' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} padding="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className={`h-8 w-8 rounded-lg flex items-center justify-center ${item.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <StatusBadge label={item.badge} />
              </div>
              <div className="text-2xl font-bold br-text-primary mt-3 tabular-nums">{item.value}</div>
              <div className="text-xs br-text-muted mt-0.5">{item.label}</div>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader
          title="Sample Requirement Clarity Trend"
          subtitle="Illustrative trend curve (preview dataset — not live MySQL metrics)"
          action={<StatusBadge label="Preview Data" />}
        />
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={CLARITY_TREND_SAMPLE} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="clarityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="clarity"
                name="Avg Clarity (%)"
                stroke="#4F46E5"
                strokeWidth={2.2}
                fillOpacity={1}
                fill="url(#clarityFill)"
              />
              <Area
                type="monotone"
                dataKey="unresolved"
                name="Unresolved Items"
                stroke="#F59E0B"
                strokeWidth={2}
                fill="transparent"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Preview Clarity Breakdown" subtitle="Sample project scores until AI module connects" />
          <div className="space-y-4">
            {previewProjects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActivePreviewProjectId(p.id);
                  navigate('/requirements');
                }}
                className="w-full text-left cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-semibold br-text-primary group-hover:text-[#4F46E5] transition-colors truncate">
                    {p.name}
                  </span>
                  <StatusBadge label={p.status} />
                </div>
                <ProgressBar
                  value={p.clarityScore}
                  size="sm"
                  tone={p.clarityScore >= 85 ? 'emerald' : p.clarityScore >= 60 ? 'indigo' : 'amber'}
                />
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Preview Pipeline Events" subtitle="Illustrative timeline events" />
          <div className="divide-y br-border">
            {previewTimeline.map((t) => (
              <div key={t.id} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                <Activity className="h-4 w-4 text-[#4F46E5] shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0 text-xs">
                  <span className="font-semibold br-text-primary">{t.actor}</span>{' '}
                  <span className="br-text-secondary">{t.event}</span>
                  <div className="text-[11px] br-text-muted mt-0.5">{t.projectName}</div>
                </div>
                <span className="text-[11px] br-text-muted tabular-nums shrink-0">{t.date}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
