import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  ArrowRight,
  ArrowUpRight,
  FolderKanban,
  BrainCircuit,
  Calendar,
  Clock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';
import { StaggerGroup, StaggerItem } from '../components/ui/MotionPrimitives';

function formatShortDate(value) {
  if (!value) return 'No deadline';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTimestamp(value) {
  if (!value) return '';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const {
    authUser,
    projects,
    projectsLoading,
    dashboardSummary,
    dashboardLoading,
    dashboardError,
    fetchDashboardSummary,
    fetchProjects,
    setActiveProjectId,
  } = useApp();

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const firstName = authUser?.full_name?.split(' ')[0] || 'there';
  const latestProject = dashboardSummary?.recently_updated_projects?.[0] || projects[0] || null;

  const attentionQueue = useMemo(() => {
    const items = [];
    projects.forEach((p) => {
      if (p.status === 'Intake Captured') {
        items.push({
          id: `att-intake-${p.id}`,
          projectId: p.id,
          projectName: p.project_name,
          client: p.client?.client_name || 'Client',
          label: 'Next step',
          badge: 'Intake Captured',
          detail: 'Run Requirement Intelligence to classify confirmed, unclear, and missing items.',
          route: `/projects/${p.id}?tab=requirements`,
        });
      } else if (p.status === 'Awaiting Client Review') {
        items.push({
          id: `att-review-${p.id}`,
          projectId: p.id,
          projectName: p.project_name,
          client: p.client?.client_name || 'Client',
          label: 'Follow up',
          badge: 'Awaiting Client Review',
          detail: 'Project is waiting for client clarification or review.',
          route: `/projects/${p.id}`,
        });
      } else if (p.status === 'Changes Requested') {
        items.push({
          id: `att-chg-${p.id}`,
          projectId: p.id,
          projectName: p.project_name,
          client: p.client?.client_name || 'Client',
          label: 'Needs review',
          badge: 'Changes Requested',
          detail: 'Review requested updates while preserving the original client request.',
          route: `/projects/${p.id}`,
        });
      }
    });
    return items.slice(0, 5);
  }, [projects]);

  const openProject = (project, route) => {
    setActiveProjectId(project.id);
    navigate(route || `/projects/${project.id}`);
  };

  const metrics = [
    {
      label: 'Total projects',
      value: dashboardSummary ? dashboardSummary.total_projects : null,
      note: 'Saved in MySQL',
    },
    {
      label: 'Requiring clarification',
      value: dashboardSummary ? dashboardSummary.projects_requiring_clarification : null,
      note: 'Awaiting review or changes',
    },
    {
      label: 'Approved briefs',
      value: dashboardSummary ? dashboardSummary.approved_briefs : null,
      note: 'Signed off by clients',
    },
    {
      label: 'Active scope changes',
      value: dashboardSummary ? dashboardSummary.pending_scope_changes : null,
      note: 'Open or awaiting decision',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b br-border">
        <div className="space-y-2 max-w-2xl">
          <div className="br-label-eyebrow">{todayLabel}</div>
          <h1 className="br-editorial-heading text-4xl sm:text-[44px] leading-[1.08] br-text-primary">
            Good to see you, <span className="italic">{firstName}</span>.
          </h1>
          <p className="text-sm br-text-secondary leading-relaxed">
            {dashboardLoading && !dashboardSummary
              ? 'Loading your latest workspace status...'
              : projects.length === 0
              ? 'Your command centre is ready. Capture a client request verbatim to start building verified clarity.'
              : `You have ${dashboardSummary?.active_projects ?? projects.length} active ${
                  (dashboardSummary?.active_projects ?? projects.length) === 1 ? 'project' : 'projects'
                }${
                  dashboardSummary?.awaiting_client_review
                    ? ` and ${dashboardSummary.awaiting_client_review} awaiting client review`
                    : ''
                }.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {latestProject && (
            <Button
              variant="secondary"
              iconRight={ArrowRight}
              onClick={() => openProject(latestProject)}
            >
              Open latest project
            </Button>
          )}
          <Button icon={Plus} onClick={() => navigate('/projects/new')}>
            New project
          </Button>
        </div>
      </header>

      {dashboardError && (
        <ErrorState
          title="Could not load live dashboard data"
          message={dashboardError}
          onRetry={() => {
            fetchDashboardSummary();
            fetchProjects();
          }}
        />
      )}

      {/* Editorial Metric Ledger (hairline-divided, staggered entrance, real DB records only) */}
      <section aria-label="Workspace overview" className="br-surface rounded-xl overflow-hidden">
        <StaggerGroup className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-x-0 br-border">
          {metrics.map((m, idx) => (
            <StaggerItem
              key={m.label}
              className={`px-5 py-4 sm:px-6 sm:py-5 ${idx % 2 === 1 ? 'border-l lg:border-l-0' : ''}`}
            >
              <div className="br-label-eyebrow">{m.label}</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight br-text-primary tabular-nums">
                  {m.value !== null ? m.value : '—'}
                </span>
              </div>
              <div className="text-[11px] br-text-muted mt-1">{m.note}</div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      {/* Calm 5-step workflow guide for first-time freelancers and judges */}
      <section aria-label="Clarity workflow" className="rounded-xl border br-border bg-[var(--bg-subtle)]/40 px-4 py-3.5 sm:px-5">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="br-label-eyebrow">How BriefReady works</span>
          <span className="text-[11px] br-text-muted hidden sm:inline">From raw client request to approved brief</span>
        </div>
        <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          {[
            { step: '1', label: 'Capture Request', note: 'Paste verbatim message', route: '/projects/new' },
            { step: '2', label: 'AI Analysis', note: 'Extract EN / HI / MR', route: '/requirements' },
            { step: '3', label: 'Validate Scope', note: 'Verify evidence & risks', route: '/validation' },
            { step: '4', label: 'Client Approval', note: 'Share review & brief', route: '/brief-approval' },
            { step: '5', label: 'Estimate & Monitor', note: 'Effort, changes, reports', route: '/estimation' },
          ].map((s) => (
            <li key={s.step}>
              <button
                type="button"
                onClick={() => navigate(s.route)}
                className="w-full text-left rounded-lg border br-border bg-[var(--bg-surface)] px-3 py-2 hover:border-[var(--brand-primary)] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 font-semibold br-text-primary">
                  <span className="text-[10px] font-mono text-[var(--brand-text)] bg-[var(--brand-soft)] px-1.5 py-0.5 rounded">
                    {s.step}
                  </span>
                  <span className="truncate">{s.label}</span>
                </div>
                <div className="text-[11px] br-text-muted mt-0.5 truncate">{s.note}</div>
              </button>
            </li>
          ))}
        </ol>
      </section>

      {/* Main asymmetric two-column command workspace */}
      {dashboardLoading && !dashboardSummary ? (
        <LoadingState label="Syncing projects from your workspace..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left rail: Projects list */}
          <section className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold br-text-primary tracking-tight">
                  Your projects
                </h2>
                <p className="text-xs br-text-muted mt-0.5">
                  Recently updated client records from your workspace
                </p>
              </div>
              <Button variant="ghost" size="sm" iconRight={ArrowRight} onClick={() => navigate('/projects')}>
                All projects
              </Button>
            </div>

            {projectsLoading && projects.length === 0 ? (
              <LoadingState label="Loading projects..." />
            ) : projects.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="Create your first project to preserve the client's original request and run structured requirement analysis."
                actionLabel="Create your first project"
                onAction={() => navigate('/projects/new')}
              />
            ) : (
              <div className="br-surface rounded-xl divide-y br-border overflow-hidden">
                {projects.slice(0, 6).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openProject(p)}
                    className="w-full text-left px-5 py-4 hover:bg-[var(--bg-subtle)]/70 transition-colors cursor-pointer group block"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono br-text-muted">{p.project_code}</span>
                          <span className="text-[11px] br-text-muted">· {p.category}</span>
                        </div>
                        <h3 className="text-[15px] font-semibold br-text-primary mt-1 group-hover:text-[var(--brand-primary)] transition-colors">
                          {p.project_name}
                        </h3>
                      </div>
                      <StatusBadge label={p.status} dot />
                    </div>
                    <p className="text-xs br-text-muted mt-2 line-clamp-2 leading-relaxed">
                      {p.original_request}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] br-text-muted">
                      <div className="flex items-center gap-3">
                        <span className="font-medium br-text-secondary">
                          {p.client?.client_name || 'No client'}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="h-3 w-3" />
                          {formatShortDate(p.deadline)}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--brand-primary)] opacity-85 group-hover:opacity-100">
                        Open workspace <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Right rail: Needs Attention, Next Step & Activity */}
          <aside className="lg:col-span-5 space-y-6">
            {/* Recommended Next Action */}
            <Card className="border-[var(--brand-soft-border)] bg-[var(--brand-soft)]/55">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-[var(--brand-primary)] text-white flex items-center justify-center shrink-0">
                  <BrainCircuit className="h-4.5 w-4.5" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <div className="br-label-eyebrow text-[var(--brand-text)]">What to do next</div>
                  <h3 className="text-sm font-semibold br-text-primary">
                    {latestProject
                      ? `Review requirements for ${latestProject.project_name}`
                      : 'Capture your first client request'}
                  </h3>
                  <p className="text-xs br-text-secondary leading-relaxed">
                    {latestProject
                      ? 'Separate confirmed statements from vague phrases and missing details before quoting scope.'
                      : 'Paste an email or chat message verbatim so every requirement traces back to client wording.'}
                  </p>
                  <Button
                    size="sm"
                    variant="primary"
                    className="mt-2"
                    iconRight={ArrowRight}
                    onClick={() =>
                      latestProject
                        ? openProject(latestProject, `/projects/${latestProject.id}?tab=requirements`)
                        : navigate('/projects/new')
                    }
                  >
                    {latestProject ? 'Open Requirement Intelligence' : 'Create Project'}
                  </Button>
                </div>
              </div>
            </Card>

            {/* Needs Attention */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold br-text-primary tracking-tight">
                Needs attention
              </h2>
              {attentionQueue.length === 0 ? (
                <div className="rounded-xl border border-dashed br-border px-4 py-6 text-xs br-text-muted text-center">
                  No projects currently require follow-up.
                </div>
              ) : (
                <div className="br-surface rounded-xl divide-y br-border overflow-hidden">
                  {attentionQueue.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveProjectId(item.projectId);
                        navigate(item.route);
                      }}
                      className="w-full text-left px-4 py-3.5 hover:bg-[var(--bg-subtle)]/65 transition-colors cursor-pointer block"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold br-text-primary truncate">
                          {item.projectName}
                        </span>
                        <StatusBadge label={item.badge} />
                      </div>
                      <p className="text-[11px] br-text-muted mt-1 leading-relaxed">
                        {item.detail}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Activity */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold br-text-primary tracking-tight">
                Recent activity
              </h2>
              {!dashboardSummary?.recent_activity?.length ? (
                <div className="rounded-xl border border-dashed br-border px-4 py-6 text-xs br-text-muted text-center">
                  Activity appears here as projects are created or updated.
                </div>
              ) : (
                <div className="br-surface rounded-xl divide-y br-border overflow-hidden">
                  {dashboardSummary.recent_activity.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => navigate(`/projects/${act.project_id}`)}
                      className="w-full text-left px-4 py-3 hover:bg-[var(--bg-subtle)]/65 transition-colors cursor-pointer flex items-start gap-2.5"
                    >
                      <Clock className="h-3.5 w-3.5 br-text-muted shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium br-text-primary truncate">
                          {act.project_name}
                        </div>
                        <div className="text-[11px] br-text-muted mt-0.5 leading-snug">
                          {act.event}
                        </div>
                        <div className="text-[10px] br-text-muted mt-0.5 tabular-nums">
                          {formatTimestamp(act.timestamp)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Live Module Status Summary */}
            <div className="rounded-xl border br-border bg-[var(--bg-subtle)]/55 px-4 py-3 text-[11px] br-text-secondary leading-relaxed space-y-1">
              <div className="font-semibold br-text-primary">Workflow snapshot</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                <span>
                  Pending review workspaces:{' '}
                  <strong className="br-text-primary">
                    {dashboardSummary?.projects_with_pending_decisions ?? 0}
                  </strong>
                </span>
                <span>
                  Open scope changes:{' '}
                  <strong className="br-text-primary">
                    {dashboardSummary?.pending_scope_changes ?? 0}
                  </strong>
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
