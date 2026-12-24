import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Compass,
  Sparkles,
  RefreshCw,
  Plus,
  Users,
  Layers,
  Route,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Trash2,
  FolderKanban,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { understandingService } from '../api/services';
import { WireframeBlueprintPreview } from '../components/understanding/WireframeBlueprintPreview';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, Input, Textarea, Select } from '../components/ui/FormInput';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';

const DISPLAY_STATUS = {
  confirmed: 'Confirmed',
  proposed: 'Proposed',
  needs_clarification: 'Needs Clarification',
};

const SEVERITY_COLORS = {
  critical: '#B42318',
  high: '#B54708',
  medium: '#3730A3',
  low: '#067647',
};

const DISPLAY_SEVERITY = {
  critical: 'Critical',
  high: 'Important',
  medium: 'Medium',
  low: 'Low',
};

export default function ProjectUnderstandingPage({ embeddedProjectId = null, embeddedProject = null }) {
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
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [activeSubTab, setActiveSubTab] = useState('blueprint'); // blueprint | journeys | structure | risks
  const [selectedScreenId, setSelectedScreenId] = useState(null);
  const [journeyLayout, setJourneyLayout] = useState('vertical'); // vertical | horizontal

  // Risk create modal
  const [riskModalOpen, setRiskModalOpen] = useState(false);
  const [riskForm, setRiskForm] = useState({
    title: '',
    category: 'Scope',
    description: '',
    impact: 3,
    uncertainty: 3,
    dependency: 3,
    mitigation: '',
  });
  const [savingRisk, setSavingRisk] = useState(false);
  const [deleteRiskTarget, setDeleteRiskTarget] = useState(null);

  const loadOverview = useCallback(async (projectId) => {
    if (!projectId) {
      setOverview(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await understandingService.getOverview(projectId);
      setOverview(data);
      setSelectedScreenId((prev) => {
        if (prev && data.blueprint?.screens?.some((s) => s.id === prev)) return prev;
        return data.blueprint?.screens?.[0]?.id ?? null;
      });
    } catch (err) {
      setError(err.message || 'Unable to load project understanding data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(resolvedProjectId);
  }, [resolvedProjectId, loadOverview]);

  const handleGenerate = async () => {
    if (!resolvedProjectId || generating) return;
    setGenerating(true);
    try {
      const data = await understandingService.generate(resolvedProjectId);
      setOverview(data);
      setSelectedScreenId(data.blueprint?.screens?.[0]?.id ?? null);
      addToast(`Project blueprint v${data.blueprint?.version} generated from saved records.`, 'success');
    } catch (err) {
      addToast(err.message || 'Could not generate project blueprint.', 'warning');
    } finally {
      setGenerating(false);
    }
  };

  const handleRiskScoreChange = async (risk, field, rawVal) => {
    const val = Math.max(1, Math.min(5, Number(rawVal) || 1));
    // Optimistically update local score immediately for responsive slider UX
    setOverview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        risks: prev.risks
          .map((r) => {
            if (r.id !== risk.id) return r;
            const next = { ...r, [field]: val };
            const score = next.impact * next.uncertainty * next.dependency;
            const severity = score >= 60 ? 'critical' : score >= 30 ? 'high' : score >= 15 ? 'medium' : 'low';
            return { ...next, priority_score: score, severity };
          })
          .sort((a, b) => b.priority_score - a.priority_score),
      };
    });
    try {
      await understandingService.updateRisk(resolvedProjectId, risk.id, { [field]: val });
    } catch (err) {
      addToast(err.message || 'Could not save risk score.', 'warning');
      loadOverview(resolvedProjectId);
    }
  };

  const handleRiskStatusChange = async (risk, status) => {
    try {
      await understandingService.updateRisk(resolvedProjectId, risk.id, { status });
      await loadOverview(resolvedProjectId);
      addToast(`Risk marked ${status}.`, 'success');
    } catch (err) {
      addToast(err.message || 'Could not update risk status.', 'warning');
    }
  };

  const handleCreateRisk = async (e) => {
    e.preventDefault();
    if (!riskForm.title.trim() || !riskForm.description.trim()) {
      addToast('Enter a risk title and description.', 'warning');
      return;
    }
    setSavingRisk(true);
    try {
      await understandingService.createRisk(resolvedProjectId, {
        ...riskForm,
        title: riskForm.title.trim(),
        description: riskForm.description.trim(),
        mitigation: riskForm.mitigation.trim() || null,
      });
      setRiskModalOpen(false);
      setRiskForm({
        title: '',
        category: 'Scope',
        description: '',
        impact: 3,
        uncertainty: 3,
        dependency: 3,
        mitigation: '',
      });
      await loadOverview(resolvedProjectId);
      addToast('Risk added to Risk Radar.', 'success');
    } catch (err) {
      addToast(err.message || 'Could not add risk.', 'warning');
    } finally {
      setSavingRisk(false);
    }
  };

  const handleDeleteRisk = async () => {
    if (!deleteRiskTarget) return;
    try {
      await understandingService.deleteRisk(resolvedProjectId, deleteRiskTarget.id);
      await loadOverview(resolvedProjectId);
      addToast('Risk removed.', 'info');
    } catch (err) {
      addToast(err.message || 'Could not delete risk.', 'warning');
    }
  };

  const activeScreen = useMemo(
    () => overview?.blueprint?.screens?.find((s) => s.id === selectedScreenId) || null,
    [overview, selectedScreenId]
  );

  if (!embeddedProjectId && projectsLoading && projects.length === 0) {
    return <LoadingState label="Loading projects..." />;
  }

  if (!selectedProject) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No project selected"
        description="Create a project first to generate its proposed blueprint and risk radar."
        actionLabel="Create project"
        onAction={() => navigate('/projects/new')}
      />
    );
  }

  const bp = overview?.blueprint;
  const risks = overview?.risks || [];
  const summary = overview?.summary || {
    total_screens: 0,
    confirmed_screens: 0,
    proposed_screens: 0,
    clarification_screens: 0,
    explicit_roles: 0,
    proposed_roles: 0,
    total_risks: 0,
    critical_risks: 0,
    high_risks: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${embeddedProjectId ? '' : 'pb-5 border-b br-border'}`}>
        <div className="space-y-1 min-w-0">
          {!embeddedProjectId && (
            <div className="br-label-eyebrow">Module 04 · Visual Blueprint &amp; Risk Radar</div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className={embeddedProjectId ? 'text-xl font-bold tracking-tight br-text-primary' : 'br-editorial-heading text-4xl br-text-primary'}>
              Project Understanding &amp; Risk Analysis
            </h1>
            {bp && <StatusBadge label={`Blueprint v${bp.version}`} />}
          </div>
          <p className="text-xs br-text-muted">
            {selectedProject.project_name} ·{' '}
            {bp?.source_summary || 'Generate a proposed structural blueprint directly from your saved project data.'}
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
          <Button
            icon={bp ? RefreshCw : Sparkles}
            disabled={generating}
            onClick={handleGenerate}
          >
            {generating ? 'Generating...' : bp ? 'Regenerate blueprint' : 'Generate blueprint'}
          </Button>
        </div>
      </div>

      {error && (
        <ErrorState
          title="Could not load project understanding"
          message={error}
          onRetry={() => loadOverview(resolvedProjectId)}
        />
      )}

      {loading ? (
        <LoadingState label="Loading blueprint and risk register..." />
      ) : !bp ? (
        <EmptyState
          icon={Compass}
          title="No proposed blueprint yet"
          description="Generate a structured blueprint from this project’s saved request, Requirement Intelligence analysis, and scope items. No paid AI calls are triggered."
          actionLabel={generating ? 'Generating...' : 'Generate blueprint'}
          onAction={handleGenerate}
        />
      ) : (
        <>
          {/* Proposed warning */}
          <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-[var(--brand-soft-border)] bg-[var(--brand-soft)]/55 px-4 py-3 text-xs text-[var(--brand-text)]">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              <strong>Proposed Project Blueprint — Not a completed or approved website.</strong>{' '}
              Objective: {bp.project_objective || 'Not specified'} · Project type: <strong>{bp.project_type || 'Not specified'}</strong>.
            </span>
          </div>

          {/* Summary Strip */}
          <section className="br-surface rounded-xl overflow-hidden">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x br-border">
              {[
                { label: 'Proposed screens', value: summary.total_screens },
                { label: 'Need clarification', value: summary.clarification_screens },
                { label: 'Explicit roles', value: summary.explicit_roles },
                { label: 'Proposed roles', value: summary.proposed_roles },
                { label: 'Tracked risks', value: summary.total_risks },
                { label: 'Open critical', value: summary.critical_risks },
              ].map((m, i) => (
                <div key={m.label} className={`px-4 py-3.5 ${i % 2 === 1 ? 'border-l lg:border-l-0' : ''}`}>
                  <div className="text-[10px] font-semibold uppercase tracking-wider br-text-muted">{m.label}</div>
                  <div className="text-2xl font-bold br-text-primary tabular-nums mt-1.5">{m.value}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Sub-navigation */}
          <div className="border-b br-border flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'blueprint', label: `Visual Blueprint (${bp.screens.length})`, icon: Compass },
              { id: 'journeys', label: `User Journeys (${bp.journeys.length})`, icon: Route },
              { id: 'structure', label: `Roles & Areas (${bp.roles.length})`, icon: Users },
              { id: 'risks', label: `Risk Radar (${risks.length})`, icon: AlertTriangle },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[12.5px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    activeSubTab === tab.id
                      ? 'border-[var(--brand-primary)] br-text-primary'
                      : 'border-transparent br-text-muted hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* === TAB 1: VISUAL PROJECT BLUEPRINT === */}
          {activeSubTab === 'blueprint' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Screen selector */}
              <div className="xl:col-span-3 br-surface rounded-xl divide-y br-border overflow-hidden">
                {bp.screens.map((scr) => (
                  <button
                    key={scr.id}
                    type="button"
                    onClick={() => setSelectedScreenId(scr.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer block ${
                      scr.id === selectedScreenId ? 'bg-[var(--brand-soft)]/70' : 'hover:bg-[var(--bg-subtle)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10.5px] font-mono br-text-muted">{scr.id}</span>
                      <StatusBadge label={DISPLAY_STATUS[scr.status] || 'Proposed'} />
                    </div>
                    <div className="text-[13px] font-semibold br-text-primary">{scr.name}</div>
                  </button>
                ))}
              </div>

              {/* Wireframe Preview + Inspector */}
              <div className="xl:col-span-9 space-y-5">
                {activeScreen && (
                  <>
                    <WireframeBlueprintPreview screen={activeScreen} />

                    <Card className="space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="br-label-eyebrow">Screen specification · Proposed</div>
                          <h2 className="text-lg font-semibold br-text-primary mt-0.5">{activeScreen.name}</h2>
                        </div>
                        <StatusBadge label={DISPLAY_STATUS[activeScreen.status] || 'Proposed'} dot />
                      </div>
                      <p className="text-sm br-text-secondary leading-relaxed">{activeScreen.purpose}</p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t br-border text-xs">
                        <div>
                          <div className="font-semibold br-text-primary mb-1.5">Main sections</div>
                          <ul className="space-y-1.5">
                            {activeScreen.sections.map((sec) => (
                              <li key={sec.label} className="flex items-center justify-between gap-2">
                                <span className="br-text-secondary">{sec.label}</span>
                                <StatusBadge label={DISPLAY_STATUS[sec.status] || 'Proposed'} />
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="font-semibold br-text-primary mb-1.5">Expected interactions</div>
                          <ul className="list-disc pl-4 space-y-1 br-text-secondary">
                            {activeScreen.interactions.map((ix) => (
                              <li key={ix}>{ix}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="rounded-lg bg-[var(--bg-subtle)]/70 border br-border p-3 text-xs space-y-1">
                        <div className="font-semibold br-text-primary">Evidence / proposal reasoning</div>
                        <p className="br-text-secondary">{activeScreen.evidence_or_reasoning}</p>
                        {activeScreen.related_requirement_ids?.length > 0 && (
                          <div className="text-[11px] br-text-muted">
                            Linked requirement IDs: {activeScreen.related_requirement_ids.map((id) => `#${id}`).join(', ')}
                          </div>
                        )}
                      </div>

                      {activeScreen.unresolved_questions?.length > 0 && (
                        <div className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] dark:bg-amber-500/10 p-3 text-xs text-[#93370D] dark:text-amber-200 space-y-1">
                          <div className="font-semibold">Unresolved questions</div>
                          <ul className="list-disc pl-4 space-y-0.5">
                            {activeScreen.unresolved_questions.map((q) => (
                              <li key={q}>{q}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </Card>
                  </>
                )}
              </div>
            </div>
          )}

          {/* === TAB 2: USER JOURNEYS === */}
          {activeSubTab === 'journeys' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs br-text-muted">
                  Proposed workflows derived from requirements — not approved final journeys.
                </p>
                <div className="inline-flex rounded-lg border br-border bg-[var(--bg-surface)] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setJourneyLayout('vertical')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      journeyLayout === 'vertical' ? 'bg-[var(--bg-subtle)] font-semibold br-text-primary' : 'br-text-muted'
                    }`}
                  >
                    Vertical flow
                  </button>
                  <button
                    type="button"
                    onClick={() => setJourneyLayout('horizontal')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      journeyLayout === 'horizontal' ? 'bg-[var(--bg-subtle)] font-semibold br-text-primary' : 'br-text-muted'
                    }`}
                  >
                    Horizontal flow
                  </button>
                </div>
              </div>

              {bp.journeys.map((journey) => (
                <Card key={journey.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="br-label-eyebrow">Role: {journey.role}</div>
                      <h3 className="text-base font-semibold br-text-primary mt-0.5">{journey.name}</h3>
                    </div>
                    <StatusBadge label={DISPLAY_STATUS[journey.status] || 'Proposed'} dot />
                  </div>

                  <div
                    className={
                      journeyLayout === 'horizontal'
                        ? 'flex flex-col md:flex-row md:items-stretch gap-3 overflow-x-auto pb-2'
                        : 'flex flex-col gap-2 max-w-xl'
                    }
                  >
                    {journey.steps.map((step, idx) => (
                      <div
                        key={step.step_number}
                        className={
                          journeyLayout === 'horizontal'
                            ? 'flex flex-col md:flex-row md:items-center gap-2 shrink-0 md:w-[220px]'
                            : 'flex flex-col items-stretch gap-2'
                        }
                      >
                        <div
                          className={`rounded-xl border p-3.5 space-y-1.5 flex-1 ${
                            step.status === 'needs_clarification'
                              ? 'border-dashed border-[#FEDF89] bg-[#FFFAEB]/60 dark:bg-amber-500/10'
                              : step.status === 'confirmed'
                              ? 'border-[#ABEFC6] bg-[#ECFDF3]/55 dark:bg-emerald-500/10'
                              : 'br-border bg-[var(--bg-surface)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10.5px] font-mono font-semibold text-[var(--brand-primary)]">
                              Step {step.step_number}
                            </span>
                            <StatusBadge label={DISPLAY_STATUS[step.status] || 'Proposed'} />
                          </div>
                          <div className="text-xs font-semibold br-text-primary">{step.title}</div>
                          <p className="text-[11px] br-text-secondary leading-snug">{step.explanation}</p>
                          {step.unresolved_decision && (
                            <p className="text-[10.5px] font-medium text-[#B54708] pt-1">
                              Unresolved: {step.unresolved_decision}
                            </p>
                          )}
                        </div>
                        {idx < journey.steps.length - 1 && (
                          <div className="flex justify-center br-text-muted">
                            {journeyLayout === 'horizontal' ? (
                              <ArrowRight className="h-4 w-4 hidden md:block" />
                            ) : (
                              <ArrowDown className="h-4 w-4" />
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* === TAB 3: USER ROLES & FUNCTIONAL AREAS === */}
          {activeSubTab === 'structure' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader
                  title="User roles"
                  subtitle="Explicitly requested roles remain separate from proposed roles"
                />
                <div className="space-y-3">
                  {bp.roles.map((role) => (
                    <div
                      key={role.name}
                      className={`rounded-xl border p-3.5 space-y-1 ${
                        role.origin === 'proposed' ? 'border-dashed br-border bg-[var(--bg-sidebar)]' : 'br-border'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold br-text-primary">{role.name}</span>
                        <StatusBadge
                          label={role.origin === 'explicitly_requested' ? 'Confirmed' : 'Proposed'}
                          dashed={role.origin === 'proposed'}
                        />
                      </div>
                      <p className="text-xs br-text-secondary">{role.description}</p>
                      {role.evidence_note && (
                        <p className="text-[11px] br-text-muted italic">{role.evidence_note}</p>
                      )}
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Core functional areas"
                  subtitle="Grouped strictly from project requirements and scope items"
                />
                {bp.functional_areas.length === 0 ? (
                  <p className="text-xs br-text-muted py-6 text-center">
                    Run Requirement Intelligence to populate functional areas automatically.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {bp.functional_areas.map((area) => (
                      <div key={area.name} className="rounded-xl border br-border p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold br-text-primary flex items-center gap-2">
                            <Layers className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                            {area.name}
                          </span>
                          <StatusBadge label={DISPLAY_STATUS[area.status] || 'Proposed'} />
                        </div>
                        <ul className="list-disc pl-5 text-xs br-text-secondary space-y-0.5">
                          {area.requirement_titles.map((t) => (
                            <li key={t}>{t}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* === TAB 4: PROJECT RISK RADAR === */}
          {activeSubTab === 'risks' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border br-border bg-[var(--bg-sidebar)] px-4 py-3 text-xs br-text-secondary">
                <span>
                  <strong className="br-text-primary">Risk Score = Impact × Uncertainty × Dependency</strong> (each 1–5, max 125). This is a <strong>prioritisation heuristic</strong>, not a statistical probability of project failure.
                </span>
                <Button size="sm" icon={Plus} onClick={() => setRiskModalOpen(true)}>
                  Add risk
                </Button>
              </div>

              {risks.length === 0 ? (
                <EmptyState
                  icon={AlertTriangle}
                  title="No risks recorded yet"
                  description="Add a risk manually or run Requirement Intelligence first and regenerate the blueprint to derive risks from unclear/missing requirements."
                  actionLabel="Add risk"
                  onAction={() => setRiskModalOpen(true)}
                />
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <div className="xl:col-span-7 space-y-3">
                    {risks.map((risk) => (
                      <Card key={risk.id} className="space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="text-[10.5px] font-medium br-text-muted">{risk.category}</span>
                              <StatusBadge label={DISPLAY_SEVERITY[risk.severity] || 'Medium'} dot />
                              <span className="text-[10px] br-text-muted capitalize">({risk.status})</span>
                            </div>
                            <h3 className="text-sm font-semibold br-text-primary">{risk.title}</h3>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xl font-bold br-text-primary tabular-nums">
                              {risk.priority_score}
                              <span className="text-xs font-normal br-text-muted">/125</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setDeleteRiskTarget(risk)}
                              className="p-1.5 rounded br-text-muted hover:text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                              aria-label="Delete risk"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs br-text-secondary leading-relaxed">{risk.description}</p>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t br-border">
                          {[
                            { field: 'impact', label: 'Impact (1–5)' },
                            { field: 'uncertainty', label: 'Uncertainty (1–5)' },
                            { field: 'dependency', label: 'Dependency (1–5)' },
                          ].map(({ field, label }) => (
                            <div key={field} className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="br-text-muted">{label}</span>
                                <span className="font-bold br-text-primary tabular-nums">{risk[field]}</span>
                              </div>
                              <input
                                type="range"
                                min="1"
                                max="5"
                                step="1"
                                value={risk[field]}
                                onChange={(e) => handleRiskScoreChange(risk, field, e.target.value)}
                                className="w-full accent-[var(--brand-primary)] cursor-pointer"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t br-border text-[11px]">
                          <span className="br-text-muted">
                            <strong>Mitigation:</strong> {risk.mitigation || 'Not defined yet'}
                          </span>
                          <select
                            aria-label="Risk status"
                            value={risk.status}
                            onChange={(e) => handleRiskStatusChange(risk, e.target.value)}
                            className="rounded border br-border bg-[var(--bg-surface)] px-2 py-1 text-[11px] br-text-primary"
                          >
                            <option value="open">Open</option>
                            <option value="mitigated">Mitigated</option>
                            <option value="accepted">Accepted</option>
                            <option value="resolved">Resolved</option>
                          </select>
                        </div>
                      </Card>
                    ))}
                  </div>

                  <Card className="xl:col-span-5 xl:sticky xl:top-20">
                    <CardHeader
                      title="Priority score comparison"
                      subtitle="Live updates as you adjust Impact / Uncertainty / Dependency"
                    />
                    <div className="h-[280px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={risks.slice(0, 8).map((r) => ({
                            name: r.title.length > 18 ? `${r.title.slice(0, 18)}…` : r.title,
                            score: r.priority_score,
                            color: SEVERITY_COLORS[r.severity] || '#3730A3',
                          }))}
                          layout="vertical"
                          margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DB" horizontal={false} />
                          <XAxis type="number" domain={[0, 125]} tick={{ fontSize: 11, fill: '#667085' }} />
                          <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 10.5, fill: '#3D4450' }} />
                          <Tooltip
                            contentStyle={{ borderRadius: '10px', border: '1px solid #E5E2DB', fontSize: '12px' }}
                          />
                          <Bar dataKey="score" name="Risk Score" radius={[0, 6, 6, 0]} maxBarSize={24}>
                            {risks.slice(0, 8).map((r) => (
                              <Cell key={r.id} fill={SEVERITY_COLORS[r.severity] || '#3730A3'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="text-[10.5px] br-text-muted mt-3">
                      Bands: 60–125 Critical · 30–59 High · 15–29 Medium · 1–14 Low
                    </p>
                  </Card>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Add Risk Modal */}
      <Modal
        open={riskModalOpen}
        onClose={() => setRiskModalOpen(false)}
        title="Add project risk"
        subtitle="Risk Score = Impact × Uncertainty × Dependency (1–5 each)."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRiskModalOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateRisk} disabled={savingRisk}>
              {savingRisk ? 'Saving...' : 'Add risk'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateRisk} className="space-y-3.5">
          <FormField label="Risk title" required>
            <Input
              placeholder="e.g., Third-party payment API compliance delay"
              value={riskForm.title}
              onChange={(e) => setRiskForm((f) => ({ ...f, title: e.target.value }))}
            />
          </FormField>
          <FormField label="Category">
            <Input
              value={riskForm.category}
              onChange={(e) => setRiskForm((f) => ({ ...f, category: e.target.value }))}
            />
          </FormField>
          <FormField label="Description" required>
            <Textarea
              rows={2}
              value={riskForm.description}
              onChange={(e) => setRiskForm((f) => ({ ...f, description: e.target.value }))}
            />
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            {[
              { field: 'impact', label: 'Impact' },
              { field: 'uncertainty', label: 'Uncertainty' },
              { field: 'dependency', label: 'Dependency' },
            ].map(({ field, label }) => (
              <FormField key={field} label={`${label} (1–5)`}>
                <Select
                  value={riskForm[field]}
                  onChange={(e) => setRiskForm((f) => ({ ...f, [field]: Number(e.target.value) }))}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </Select>
              </FormField>
            ))}
          </div>
          <div className="text-xs font-medium br-text-primary">
            Calculated Priority Score:{' '}
            <span className="font-bold text-[var(--brand-primary)]">
              {riskForm.impact * riskForm.uncertainty * riskForm.dependency} / 125
            </span>
          </div>
          <FormField label="Mitigation plan (optional)">
            <Textarea
              rows={2}
              value={riskForm.mitigation}
              onChange={(e) => setRiskForm((f) => ({ ...f, mitigation: e.target.value }))}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteRiskTarget)}
        onClose={() => setDeleteRiskTarget(null)}
        onConfirm={handleDeleteRisk}
        title="Delete this risk?"
        message={`Remove "${deleteRiskTarget?.title}" from the Risk Radar?`}
        confirmLabel="Delete risk"
        variant="danger"
      />
    </div>
  );
}
