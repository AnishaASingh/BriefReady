import { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Wallet,
  Building2,
  Lock,
  Pencil,
  MoreHorizontal,
  Trash2,
  BrainCircuit,
  ShieldCheck,
  Compass,
  Inbox,
  FileCheck2,
  GitCompareArrows,
  Calculator,
  Activity,
  LayoutDashboard,
  ArrowRight,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { monitoringService, projectService, requirementService } from '../api/services';
import { PROJECT_CATEGORIES } from '../data/constants';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Dropdown, DropdownItem } from '../components/ui/Dropdown';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, Input, Textarea, Select } from '../components/ui/FormInput';
import { LoadingState, ErrorState } from '../components/ui/States';
import { AnimatedPanel } from '../components/ui/MotionPrimitives';
import RequirementsPage from './RequirementsPage';
import ValidationScopePage from './ValidationScopePage';
import ProjectUnderstandingPage from './ProjectUnderstandingPage';
import ClientDecisionInboxPage from './ClientDecisionInboxPage';
import BriefApprovalPage from './BriefApprovalPage';
import ScopeChangePage from './ScopeChangePage';
import EstimationPage from './EstimationPage';
import ProjectMonitoringPage from './ProjectMonitoringPage';

const PROJECT_STATUSES = [
  'Intake Captured',
  'Awaiting Client Review',
  'Brief Proposed',
  'Brief Approved',
  'Changes Requested',
  'In Progress',
  'Completed',
  'Archived',
];

const WORKSPACE_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'requirements', label: 'Requirement Intelligence', icon: BrainCircuit },
  { id: 'validation', label: 'Validation & Scope', icon: ShieldCheck },
  { id: 'understanding', label: 'Project Understanding', icon: Compass },
  { id: 'decisions', label: 'Client Decisions', icon: Inbox },
  { id: 'brief', label: 'Project Brief', icon: FileCheck2 },
  { id: 'scope', label: 'Scope Changes', icon: GitCompareArrows },
  { id: 'estimation', label: 'Estimation', icon: Calculator },
  { id: 'activity', label: 'Monitoring & Reports', icon: Activity },
];

function formatDate(value) {
  if (!value) return 'Not specified';
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { setActiveProjectId, updateProjectRecord, deleteProjectRecord } = useApp();

  const activeTab = searchParams.get('tab') || 'overview';
  const [project, setProject] = useState(null);
  const [latestAnalysisMeta, setLatestAnalysisMeta] = useState(undefined); // undefined=loading, null=none, obj=exists
  const [monitoringMeta, setMonitoringMeta] = useState(undefined); // undefined=loading, null=unavailable, obj=exists
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadProject = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await projectService.getById(projectId);
      setProject(data);
      setActiveProjectId(data.id);
      // Read-only checks for existing analysis & monitoring — never triggers paid AI calls
      requirementService
        .getLatest(data.id)
        .then((res) => setLatestAnalysisMeta(res || null))
        .catch(() => setLatestAnalysisMeta(null));
      monitoringService
        .getOverview(data.id)
        .then((res) => setMonitoringMeta(res || null))
        .catch(() => setMonitoringMeta(null));
    } catch (err) {
      setError(err.message || 'Project could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProject();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const openEditModal = () => {
    if (!project) return;
    setEditForm({
      project_name: project.project_name || '',
      client_name: project.client?.client_name || '',
      client_email: project.client?.client_email || '',
      client_phone: project.client?.client_phone || '',
      category: project.category || PROJECT_CATEGORIES[0],
      status: project.status || 'Intake Captured',
      deadline: project.deadline || '',
      estimated_budget: project.estimated_budget ?? '',
      currency: project.currency || 'USD',
      additional_notes: project.additional_notes || '',
    });
    setSaveError('');
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      const updated = await updateProjectRecord(project.id, {
        project_name: editForm.project_name.trim(),
        client_name: editForm.client_name.trim(),
        client_email: editForm.client_email.trim() || null,
        client_phone: editForm.client_phone.trim() || null,
        category: editForm.category,
        status: editForm.status,
        deadline: editForm.deadline || null,
        estimated_budget:
          editForm.estimated_budget !== '' && editForm.estimated_budget !== null
            ? Number(editForm.estimated_budget).toFixed(2)
            : null,
        currency: editForm.currency,
        additional_notes: editForm.additional_notes.trim() || null,
      });
      setProject(updated);
      setEditOpen(false);
    } catch (err) {
      setSaveError(err.message || 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    await deleteProjectRecord(project.id);
    navigate('/projects', { replace: true });
  };

  if (loading) {
    return <LoadingState label="Opening project workspace..." />;
  }

  if (error || !project) {
    return (
      <div className="space-y-4">
        <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/projects')}>
          Back to projects
        </Button>
        <ErrorState
          title="Project unavailable"
          message={error || 'Project not found or you do not have permission to view it.'}
          onRetry={loadProject}
        />
      </div>
    );
  }

  const budgetDisplay =
    project.estimated_budget !== null && project.estimated_budget !== undefined
      ? `${project.currency} ${Number(project.estimated_budget).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : 'Not specified';

  return (
    <div className="space-y-6">
      {/* Dedicated Workspace Header + Underline Tabs */}
      <header className="space-y-5 border-b br-border">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/projects')}
                className="inline-flex items-center gap-1 text-xs font-medium br-text-muted hover:text-[var(--brand-primary)] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Projects
              </button>
              <span className="br-text-muted text-xs">/</span>
              <span className="text-xs font-mono br-text-muted">{project.project_code}</span>
              <StatusBadge label={project.status} dot />
            </div>
            <h1 className="br-editorial-heading text-4xl br-text-primary leading-tight">
              {project.project_name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs br-text-muted pt-0.5">
              <span className="inline-flex items-center gap-1.5 font-medium br-text-secondary">
                <Building2 className="h-3.5 w-3.5 br-text-muted" />
                {project.client?.client_name || 'No client'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(project.deadline)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5" />
                {budgetDisplay}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" icon={Pencil} onClick={openEditModal}>
              Edit project
            </Button>
            <Dropdown
              trigger={
                <Button variant="secondary" className="px-2.5" aria-label="More project actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              }
            >
              <DropdownItem
                icon={Pencil}
                label="Edit details"
                sublabel="Original request stays locked"
                onClick={openEditModal}
              />
              <DropdownItem
                icon={Trash2}
                label="Delete project"
                sublabel="Permanently removes record"
                danger
                onClick={() => setDeleteOpen(true)}
              />
            </Dropdown>
          </div>
        </div>

        {/* Clean editorial underline tab navigation */}
        <nav className="-mb-px flex items-center gap-1 overflow-x-auto" aria-label="Project modules">
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSearchParams(tab.id === 'overview' ? {} : { tab: tab.id })}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-[12.5px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-[var(--brand-primary)] br-text-primary'
                    : tab.plannedSummary
                    ? 'border-transparent br-text-muted hover:text-[var(--text-secondary)]'
                    : 'border-transparent br-text-secondary hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={isActive ? 2.1 : 1.75} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Tab Body */}
      <AnimatedPanel activeKey={activeTab}>
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-5">
            {/* Preserved Client Source Manuscript */}
            <section className="br-surface rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b br-border bg-[var(--bg-subtle)]/50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold br-text-primary">Original client request</h2>
                  <p className="text-[11px] br-text-muted">Saved verbatim as the permanent source of truth</p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium br-text-secondary">
                  <Lock className="h-3 w-3" /> Read-only source
                </span>
              </div>
              <div className="p-5 sm:p-6 border-l-[3px] border-l-[var(--brand-primary)] bg-[var(--bg-surface)]">
                <p className="text-[14.5px] br-text-primary leading-[1.7] whitespace-pre-wrap">
                  {project.original_request}
                </p>
              </div>
              <div className="px-5 py-3 border-t br-border text-[11px] br-text-muted flex flex-wrap justify-between gap-2">
                <span>Captured {formatDateTime(project.created_at)}</span>
                <span>Updated {formatDateTime(project.updated_at)}</span>
              </div>
            </section>

            {/* Latest Requirement Analysis Snapshot */}
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="br-label-eyebrow">Module 02 · Requirement Intelligence</div>
                  {latestAnalysisMeta === undefined ? (
                    <p className="text-xs br-text-muted">Checking saved analysis status...</p>
                  ) : latestAnalysisMeta === null ? (
                    <>
                      <h3 className="text-sm font-semibold br-text-primary">Not started</h3>
                      <p className="text-xs br-text-muted">
                        No requirement analysis has been run for this project yet.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold br-text-primary">
                          Version v{latestAnalysisMeta.analysis_version} saved
                        </h3>
                        <StatusBadge label="Completed" dot />
                      </div>
                      <p className="text-xs br-text-muted">
                        {latestAnalysisMeta.counts?.confirmed ?? 0} Confirmed ·{' '}
                        {latestAnalysisMeta.counts?.unclear ?? 0} Unclear ·{' '}
                        {latestAnalysisMeta.counts?.missing ?? 0} Missing ·{' '}
                        {latestAnalysisMeta.counts?.review ?? 0} Review
                      </p>
                    </>
                  )}
                </div>
                <Button
                  size="sm"
                  iconRight={ArrowRight}
                  onClick={() => setSearchParams({ tab: 'requirements' })}
                >
                  {latestAnalysisMeta ? 'Open analysis' : 'Go to analysis'}
                </Button>
              </div>
            </Card>

            {/* Real DB-backed Project Clarity Checklist */}
            {monitoringMeta && (
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b br-border">
                  <div>
                    <h3 className="text-sm font-semibold br-text-primary">Project clarity checklist</h3>
                    <p className="text-[11px] br-text-muted">
                      Calculated live from saved database records — no estimated or placeholder metrics.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold br-text-primary tabular-nums">
                      {monitoringMeta.readiness?.score ?? 0}%
                    </span>
                    <StatusBadge label={monitoringMeta.readiness?.level || 'Not Ready'} dot />
                  </div>
                </div>
                <ul className="divide-y br-border text-xs">
                  {[
                    {
                      label: 'Original client request captured',
                      done: Boolean(project.original_request),
                      detail: 'Locked read-only as source of truth',
                      tab: 'overview',
                    },
                    {
                      label: 'Requirement analysis completed',
                      done: Boolean(monitoringMeta.requirement_health?.has_analysis),
                      detail: monitoringMeta.requirement_health?.has_analysis
                        ? `v${monitoringMeta.requirement_health.latest_analysis_version} · ${monitoringMeta.requirement_health.confirmed_requirements} confirmed, ${monitoringMeta.requirement_health.open_critical_missing} critical missing`
                        : 'Run AI analysis in EN, HI, or MR',
                      tab: 'requirements',
                    },
                    {
                      label: 'Client decision review submitted',
                      done: (monitoringMeta.decision_status?.submitted_reviews ?? 0) > 0,
                      detail:
                        (monitoringMeta.decision_status?.submitted_reviews ?? 0) > 0
                          ? `${monitoringMeta.decision_status.submitted_reviews} review submitted`
                          : monitoringMeta.decision_status?.published_reviews > 0
                          ? `${monitoringMeta.decision_status.published_reviews} active link awaiting client`
                          : 'No client review published yet',
                      tab: 'decisions',
                    },
                    {
                      label: 'Project brief approved',
                      done: Boolean(monitoringMeta.brief_approval?.latest_approved_version),
                      detail: monitoringMeta.brief_approval?.latest_approved_version
                        ? `Approved v${monitoringMeta.brief_approval.latest_approved_version}`
                        : monitoringMeta.brief_approval?.pending_client_approval
                        ? 'Published brief awaiting client sign-off'
                        : 'Generate and publish brief for client approval',
                      tab: 'brief',
                    },
                  ].map((item) => (
                    <li key={item.label} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {item.done ? (
                          <CheckCircle2 className="h-4 w-4 text-[#12B76A] shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="h-4 w-4 br-text-muted shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium br-text-primary">{item.label}</div>
                          <div className="text-[11px] br-text-muted">{item.detail}</div>
                        </div>
                      </div>
                      {item.tab !== 'overview' && (
                        <button
                          type="button"
                          onClick={() => setSearchParams({ tab: item.tab })}
                          className="text-[11px] font-medium text-[var(--brand-primary)] hover:underline shrink-0 cursor-pointer"
                        >
                          {item.done ? 'View' : 'Open'}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <Card>
              <CardHeader title="Project metadata" subtitle="Editable via Edit project" />
              <dl className="space-y-3 text-xs">
                <div className="flex items-start justify-between gap-3 pb-2.5 border-b br-border">
                  <dt className="br-text-muted">Project code</dt>
                  <dd className="font-mono font-medium br-text-primary">{project.project_code}</dd>
                </div>
                <div className="flex items-start justify-between gap-3 pb-2.5 border-b br-border">
                  <dt className="br-text-muted">Category</dt>
                  <dd className="font-medium br-text-primary text-right">{project.category}</dd>
                </div>
                <div className="flex items-start justify-between gap-3 pb-2.5 border-b br-border">
                  <dt className="br-text-muted">Client email</dt>
                  <dd className="font-medium br-text-primary text-right break-all">
                    {project.client?.client_email || 'Not provided'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3 pb-2.5 border-b br-border">
                  <dt className="br-text-muted">Estimated budget</dt>
                  <dd className="font-medium br-text-primary text-right">{budgetDisplay}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="br-text-muted">Target deadline</dt>
                  <dd className="font-medium br-text-primary text-right">{formatDate(project.deadline)}</dd>
                </div>
              </dl>
            </Card>

            <Card>
              <CardHeader title="Internal notes" subtitle="Visible only in your workspace" />
              <p className="text-xs br-text-secondary leading-relaxed whitespace-pre-wrap">
                {project.additional_notes || 'No internal notes recorded.'}
              </p>
            </Card>
          </aside>
        </div>
      )}

      {activeTab === 'requirements' && (
        <RequirementsPage embeddedProjectId={project.id} embeddedProject={project} />
      )}

      {activeTab === 'validation' && (
        <ValidationScopePage embeddedProjectId={project.id} embeddedProject={project} />
      )}

      {activeTab === 'understanding' && (
        <ProjectUnderstandingPage embeddedProjectId={project.id} embeddedProject={project} />
      )}

      {activeTab === 'decisions' && (
        <ClientDecisionInboxPage embeddedProjectId={project.id} embeddedProject={project} />
      )}

      {activeTab === 'brief' && (
        <BriefApprovalPage embeddedProjectId={project.id} embeddedProject={project} />
      )}

      {activeTab === 'scope' && (
        <ScopeChangePage embeddedProjectId={project.id} embeddedProject={project} />
      )}

      {activeTab === 'estimation' && (
        <EstimationPage embeddedProjectId={project.id} embeddedProject={project} />
      )}

      {activeTab === 'activity' && (
        <ProjectMonitoringPage embeddedProjectId={project.id} embeddedProject={project} />
      )}
      </AnimatedPanel>

      {/* Edit Project Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit project details"
        subtitle="The original client request remains locked and cannot be overwritten here."
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={saving}>
              {saving ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          {saveError && (
            <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-xs text-[#B42318]">
              {saveError}
            </div>
          )}
          <FormField label="Project name" required>
            <Input
              value={editForm.project_name || ''}
              onChange={(e) => setEditForm((f) => ({ ...f, project_name: e.target.value }))}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Client name" required>
              <Input
                value={editForm.client_name || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, client_name: e.target.value }))}
              />
            </FormField>
            <FormField label="Client email">
              <Input
                type="email"
                value={editForm.client_email || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, client_email: e.target.value }))}
              />
            </FormField>
            <FormField label="Client WhatsApp phone">
              <Input
                type="tel"
                placeholder="+919876543210"
                value={editForm.client_phone || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, client_phone: e.target.value }))}
              />
            </FormField>
            <FormField label="Category">
              <Select
                value={editForm.category || PROJECT_CATEGORIES[0]}
                onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}
              >
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Status">
              <Select
                value={editForm.status || 'Intake Captured'}
                onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Deadline">
              <Input
                type="date"
                value={editForm.deadline || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, deadline: e.target.value }))}
              />
            </FormField>
            <div className="grid grid-cols-3 gap-2">
              <FormField label="Currency">
                <Select
                  value={editForm.currency || 'USD'}
                  onChange={(e) => setEditForm((f) => ({ ...f, currency: e.target.value }))}
                >
                  {['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Budget" className="col-span-2">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editForm.estimated_budget ?? ''}
                  onChange={(e) => setEditForm((f) => ({ ...f, estimated_budget: e.target.value }))}
                />
              </FormField>
            </div>
          </div>
          <FormField label="Internal notes">
            <Textarea
              rows={3}
              value={editForm.additional_notes || ''}
              onChange={(e) => setEditForm((f) => ({ ...f, additional_notes: e.target.value }))}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete this project?"
        message={`This permanently removes "${project.project_name}" (${project.project_code}) and any saved requirement analyses. This action cannot be undone.`}
        confirmLabel="Delete project"
        variant="danger"
      />
    </div>
  );
}
