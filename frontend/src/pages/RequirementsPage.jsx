import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  Lock,
  Pencil,
  History,
  RefreshCw,
  AlertTriangle,
  Info,
  FolderKanban,
  Quote,
  ArrowRight,
  ShieldCheck,
  Compass,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { requirementService, understandingService, validationService } from '../api/services';
import { Card, CardHeader } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, Input, Textarea, Select } from '../components/ui/FormInput';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';
import { AIProcessingIndicator, AnimatedPanel } from '../components/ui/MotionPrimitives';

const CLASS_META = [
  {
    key: 'confirmed',
    label: 'Confirmed',
    barColor: 'bg-[#12B76A]',
    meaning: 'Explicitly requested with verifiable source wording.',
  },
  {
    key: 'unclear',
    label: 'Unclear',
    barColor: 'bg-[#F79009]',
    meaning: 'Mentioned in the request, but details are vague or subjective.',
  },
  {
    key: 'missing',
    label: 'Missing',
    barColor: 'bg-[#F04438]',
    meaning: 'Important detail not stated — distinct from excluded scope.',
  },
  {
    key: 'review',
    label: 'Review',
    barColor: 'bg-[var(--brand-primary)]',
    meaning: 'Unverified evidence or flagged for human judgment.',
  },
];

const DISPLAY_CLASS = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
  review: 'Review',
};

const DISPLAY_PRIORITY = {
  critical: 'Critical',
  important: 'Important',
  optional: 'Optional',
};

const DISPLAY_REVIEW = {
  pending_review: 'Needs review',
  approved: 'Approved',
  needs_clarification: 'Needs Clarification',
  rejected: 'Rejected',
};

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

function ScopeContextItem({ title, items }) {
  return (
    <div className="py-3 border-b last:border-b-0 br-border grid grid-cols-1 sm:grid-cols-3 gap-2">
      <div className="text-xs font-medium br-text-secondary">{title}</div>
      <div className="sm:col-span-2 text-xs">
        {items && items.length > 0 ? (
          <ul className="space-y-1 br-text-primary">
            {items.map((item, idx) => (
              <li key={`${title}-${idx}`} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <span className="br-text-muted italic">Not specified in original request</span>
        )}
      </div>
    </div>
  );
}

export default function RequirementsPage({ embeddedProjectId = null, embeddedProject = null }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { projects, projectsLoading, activeProjectId, setActiveProjectId, addToast } = useApp();

  const resolvedProjectId = embeddedProjectId
    ? Number(embeddedProjectId)
    : Number(searchParams.get('projectId')) || activeProjectId || projects[0]?.id || null;

  const selectedProject =
    embeddedProject || projects.find((p) => p.id === resolvedProjectId) || null;

  const [analysis, setAnalysis] = useState(null);
  const [history, setHistory] = useState([]);
  const [selectedVersion, setSelectedVersion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [analyzeError, setAnalyzeError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const [confirmAnalyzeOpen, setConfirmAnalyzeOpen] = useState(false);
  const [freshlyRanVersion, setFreshlyRanVersion] = useState(null);
  const [validationOverview, setValidationOverview] = useState(null);
  const [understandingOverview, setUnderstandingOverview] = useState(null);

  const [editingReq, setEditingReq] = useState(null);
  const [reqForm, setReqForm] = useState({});
  const [savingReq, setSavingReq] = useState(false);

  const [editingAmb, setEditingAmb] = useState(null);
  const [ambForm, setAmbForm] = useState({});
  const [savingAmb, setSavingAmb] = useState(false);

  const loadAnalysis = useCallback(async (projectId, version = null) => {
    if (!projectId) {
      setAnalysis(null);
      setHistory([]);
      return;
    }
    setLoading(true);
    setError('');
    setAnalyzeError('');
    try {
      const [latestData, historyData] = await Promise.all([
        requirementService.getLatest(projectId, version),
        requirementService.getHistory(projectId),
      ]);
      setAnalysis(latestData);
      setHistory(historyData || []);
      setSelectedVersion(latestData?.analysis_version ?? null);
      // Read-only cross-module enrichment (non-fatal if unavailable)
      validationService
        .getOverview(projectId, latestData?.analysis_version ?? null)
        .then(setValidationOverview)
        .catch(() => setValidationOverview(null));
      understandingService
        .getOverview(projectId)
        .then(setUnderstandingOverview)
        .catch(() => setUnderstandingOverview(null));
    } catch (err) {
      setError(err.message || 'Unable to load saved requirement analysis.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setFreshlyRanVersion(null);
    loadAnalysis(resolvedProjectId, null);
    setStatusFilter('all');
  }, [resolvedProjectId, loadAnalysis]);

  const handleRunAnalysis = async () => {
    if (!resolvedProjectId || analyzing) return;
    setAnalyzing(true);
    setAnalyzeError('');
    try {
      const result = await requirementService.analyze(resolvedProjectId, selectedLanguage);
      setAnalysis(result);
      setSelectedVersion(result.analysis_version);
      setFreshlyRanVersion(result.analysis_version);
      const historyData = await requirementService.getHistory(resolvedProjectId);
      setHistory(historyData || []);
      setStatusFilter('all');
      addToast(`Fresh analysis v${result.analysis_version} completed and saved.`, 'success');
    } catch (err) {
      setAnalyzeError(err.message || 'AI analysis could not be completed. No fallback data was saved.');
      addToast(err.message || 'AI analysis unavailable.', 'warning');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleVersionChange = async (versionValue) => {
    const ver = Number(versionValue);
    setSelectedVersion(ver);
    await loadAnalysis(resolvedProjectId, ver);
  };

  const openEditRequirement = (req) => {
    setEditingReq(req);
    setReqForm({
      title: req.title,
      description: req.description,
      category: req.category,
      classification: req.classification,
      reason: req.reason,
      review_status: req.review_status,
    });
  };

  const handleSaveRequirement = async (e) => {
    e.preventDefault();
    if (!editingReq || !resolvedProjectId) return;
    setSavingReq(true);
    try {
      const updated = await requirementService.update(resolvedProjectId, editingReq.id, reqForm);
      setAnalysis((prev) => {
        if (!prev) return prev;
        const nextReqs = prev.requirements.map((r) => (r.id === updated.id ? updated : r));
        const nextCounts = { confirmed: 0, unclear: 0, missing: 0, review: 0 };
        nextReqs.forEach((r) => {
          if (nextCounts[r.classification] !== undefined) nextCounts[r.classification] += 1;
        });
        return { ...prev, requirements: nextReqs, counts: nextCounts };
      });
      setEditingReq(null);
      addToast('Requirement saved.', 'success');
    } catch (err) {
      addToast(err.message || 'Could not update requirement.', 'warning');
    } finally {
      setSavingReq(false);
    }
  };

  const openEditAmbiguity = (amb) => {
    setEditingAmb(amb);
    setAmbForm({
      explanation: amb.explanation,
      clarification_needed: amb.clarification_needed,
      priority: amb.priority,
      status: amb.status,
    });
  };

  const handleSaveAmbiguity = async (e) => {
    e.preventDefault();
    if (!editingAmb || !resolvedProjectId) return;
    setSavingAmb(true);
    try {
      const updated = await requirementService.updateAmbiguity(
        resolvedProjectId,
        editingAmb.id,
        ambForm
      );
      setAnalysis((prev) => ({
        ...prev,
        ambiguities: prev.ambiguities.map((a) => (a.id === updated.id ? updated : a)),
      }));
      setEditingAmb(null);
      addToast('Ambiguity updated.', 'success');
    } catch (err) {
      addToast(err.message || 'Could not update ambiguity.', 'warning');
    } finally {
      setSavingAmb(false);
    }
  };

  const handleUpdateMissingStatus = async (itemId, nextStatus) => {
    if (!resolvedProjectId) return;
    try {
      const updated = await requirementService.updateMissingInformation(
        resolvedProjectId,
        itemId,
        { status: nextStatus }
      );
      setAnalysis((prev) => ({
        ...prev,
        missing_information: (prev.missing_information || []).map((m) =>
          m.id === updated.id ? updated : m
        ),
      }));
      addToast(`Missing info marked ${nextStatus}.`, 'success');
    } catch (err) {
      addToast(err.message || 'Could not update missing information status.', 'warning');
    }
  };

  const handleUpdateDecisionStatus = async (decisionId, nextStatus) => {
    if (!resolvedProjectId) return;
    try {
      const updated = await requirementService.updateImportantDecision(
        resolvedProjectId,
        decisionId,
        { status: nextStatus }
      );
      setAnalysis((prev) => ({
        ...prev,
        important_decisions: (prev.important_decisions || []).map((d) =>
          d.id === updated.id ? updated : d
        ),
      }));
      addToast(`Decision marked ${nextStatus}.`, 'success');
    } catch (err) {
      addToast(err.message || 'Could not update decision status.', 'warning');
    }
  };

  const filteredRequirements = useMemo(() => {
    const reqs = analysis?.requirements || [];
    if (statusFilter === 'all') return reqs;
    return reqs.filter((r) => r.classification === statusFilter);
  }, [analysis, statusFilter]);

  const missingGroups = useMemo(() => {
    const list = analysis?.missing_information || [];
    return {
      critical: list.filter((m) => m.priority === 'critical'),
      important: list.filter((m) => m.priority === 'important'),
      optional: list.filter((m) => m.priority === 'optional'),
    };
  }, [analysis]);

  if (!embeddedProjectId && projectsLoading && projects.length === 0) {
    return <LoadingState label="Loading projects..." />;
  }

  if (!selectedProject) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No project selected"
        description="Create a project first to analyze its original client request."
        actionLabel="Create project"
        onAction={() => navigate('/projects/new')}
      />
    );
  }

  const counts = analysis?.counts || { confirmed: 0, unclear: 0, missing: 0, review: 0 };
  const totalReqs = counts.confirmed + counts.unclear + counts.missing + counts.review;
  const hasAnalysis = Boolean(analysis);
  const isSeededSample = analysis?.ai_provider === 'seeded_sample';
  const isFreshResult = hasAnalysis && freshlyRanVersion === analysis.analysis_version && !isSeededSample;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${embeddedProjectId ? '' : 'pb-5 border-b br-border'}`}>
        <div className="space-y-1 min-w-0">
          {!embeddedProjectId && (
            <div className="br-label-eyebrow">Module 02 · Evidence-Backed Analysis</div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className={embeddedProjectId ? 'text-xl font-bold tracking-tight br-text-primary' : 'br-editorial-heading text-4xl br-text-primary'}>
              {embeddedProjectId ? 'Requirement Intelligence' : 'Requirement Intelligence'}
            </h1>
            {hasAnalysis && <StatusBadge label={`v${analysis.analysis_version}`} />}
            {hasAnalysis && (
              <StatusBadge
                label={
                  analysis.analysis_language === 'hi'
                    ? 'हिन्दी (Hindi)'
                    : analysis.analysis_language === 'mr'
                    ? 'मराठी (Marathi)'
                    : 'English'
                }
              />
            )}
            {!hasAnalysis && <StatusBadge label="Not started" />}
          </div>
          <p className="text-xs br-text-muted">
            {selectedProject.project_name} ·{' '}
            {hasAnalysis
              ? isSeededSample
                ? `Saved sample snapshot from ${formatDateTime(analysis.created_at)} — run Analyse again for a live AI analysis.`
                : isFreshResult
                ? `Fresh live analysis saved ${formatDateTime(analysis.created_at)}${analysis.ai_provider ? ` via ${analysis.ai_provider} (${analysis.model_name})` : ''}`
                : `Saved analysis snapshot from ${formatDateTime(analysis.created_at)}${analysis.ai_provider ? ` via ${analysis.ai_provider} (${analysis.model_name})` : ''}`
              : 'Select an output language and run analysis to extract structured requirements.'}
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

          <select
            aria-label="Analysis output language"
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className="rounded-lg border br-border bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-medium br-text-primary focus:border-[var(--brand-primary)] focus:outline-none"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="mr">मराठी (Marathi)</option>
          </select>

          {history.length > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border br-border bg-[var(--bg-surface)] px-2.5">
              <History className="h-3.5 w-3.5 br-text-muted" />
              <select
                aria-label="Select analysis version"
                value={selectedVersion || ''}
                onChange={(e) => handleVersionChange(e.target.value)}
                className="bg-transparent py-2 text-xs font-medium br-text-primary focus:outline-none"
              >
                {history.map((h) => (
                  <option key={h.id} value={h.analysis_version}>
                    v{h.analysis_version} ({(h.analysis_language || 'en').toUpperCase()}) · {formatDateTime(h.created_at)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Button
            icon={hasAnalysis ? RefreshCw : Sparkles}
            disabled={analyzing}
            onClick={() => (hasAnalysis ? setConfirmAnalyzeOpen(true) : handleRunAnalysis())}
          >
            {analyzing ? 'Analysing...' : hasAnalysis ? 'Analyse again' : 'Analyse request'}
          </Button>
        </div>
      </div>

      {analyzing && (
        <AIProcessingIndicator label="Analysing client request and verifying source phrases..." />
      )}

      {error && (
        <ErrorState
          title="Could not load saved analysis"
          message={error}
          onRetry={() => loadAnalysis(resolvedProjectId, selectedVersion)}
        />
      )}

      {analyzeError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FEDF89] bg-[#FFFAEB] dark:bg-amber-500/10 dark:border-amber-500/30 px-4 py-3.5 text-xs text-[#93370D] dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-[#B54708] shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block">Live AI analysis failed</strong>
              <span className="mt-0.5 block leading-relaxed">
                {analyzeError} No hardcoded or placeholder results were substituted.
              </span>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={handleRunAnalysis} disabled={analyzing}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading saved analysis..." />
      ) : !hasAnalysis ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 br-surface rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b br-border bg-[var(--bg-subtle)]/50 flex items-center justify-between">
              <span className="text-xs font-semibold br-text-primary">Original client request</span>
              <span className="inline-flex items-center gap-1 text-[11px] br-text-muted">
                <Lock className="h-3 w-3" /> Read-only
              </span>
            </div>
            <div className="p-5 border-l-[3px] border-l-[var(--brand-primary)]">
              <p className="text-sm br-text-primary leading-[1.7] whitespace-pre-wrap">
                {selectedProject.original_request}
              </p>
            </div>
          </section>
          <div className="lg:col-span-7">
            <EmptyState
              icon={Sparkles}
              title="No requirement analysis yet"
              description="Run Analyse Request to extract structured requirements, detect vague wording, surface missing information, and list key decisions from the original client message. Previous versions are preserved automatically."
              actionLabel={analyzing ? 'Analysing...' : 'Analyse request'}
              onAction={handleRunAnalysis}
            />
          </div>
        </div>
      ) : (
        <AnimatedPanel activeKey={`req-v-${analysis?.analysis_version || 'latest'}`} className="space-y-6">
          {/* Classification Overview Strip (Segmented Proportion Bar + 4-State Inspector) */}
          <section aria-label="Requirement classifications" className="br-surface rounded-xl overflow-hidden">
            {totalReqs > 0 && (
              <div className="h-2 w-full flex bg-[var(--bg-subtle)]">
                {CLASS_META.map((item) => {
                  const pct = (counts[item.key] / totalReqs) * 100;
                  return pct > 0 ? (
                    <div
                      key={item.key}
                      className={`${item.barColor} transition-all duration-300`}
                      style={{ width: `${pct}%` }}
                      title={`${item.label}: ${counts[item.key]}`}
                    />
                  ) : null;
                })}
              </div>
            )}
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x br-border">
              {CLASS_META.map((item, idx) => {
                const active = statusFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setStatusFilter(active ? 'all' : item.key)}
                    className={`text-left px-5 py-4 transition-colors cursor-pointer ${
                      idx % 2 === 1 ? 'border-l lg:border-l-0' : ''
                    } ${active ? 'bg-[var(--brand-soft)]/70' : 'hover:bg-[var(--bg-subtle)]/60'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold br-text-primary">
                        <span className={`h-2 w-2 rounded-full ${item.barColor}`} />
                        {item.label}
                      </span>
                      <span className="text-[10px] font-medium br-text-muted">
                        {active ? 'Showing' : 'Filter'}
                      </span>
                    </div>
                    <div className="text-3xl font-bold tracking-tight br-text-primary tabular-nums mt-2">
                      {counts[item.key]}
                    </div>
                    <p className="text-[11px] br-text-muted mt-1 leading-snug">{item.meaning}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Main Asymmetric Workspace */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
            {/* Left Source & Ambiguities Column */}
            <div className="xl:col-span-4 space-y-6 xl:sticky xl:top-20">
              <section className="br-surface rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b br-border bg-[var(--bg-subtle)]/50 flex items-center justify-between">
                  <span className="text-xs font-semibold br-text-primary">Original request</span>
                  <span className="inline-flex items-center gap-1 text-[10.5px] br-text-muted">
                    <Lock className="h-3 w-3" /> Read-only
                  </span>
                </div>
                <div className="p-4 border-l-[3px] border-l-[var(--brand-primary)] max-h-[280px] overflow-y-auto">
                  <p className="text-[13.5px] br-text-primary leading-[1.65] whitespace-pre-wrap">
                    {analysis.original_request || selectedProject.original_request}
                  </p>
                </div>
                <div className="px-4 py-2.5 border-t br-border bg-[var(--bg-subtle)]/35 flex items-center justify-between gap-2 text-[10.5px] br-text-muted">
                  <span>Locked verbatim for evidence integrity.</span>
                  <button
                    type="button"
                    onClick={() => navigate('/projects/new')}
                    className="font-medium text-[var(--brand-primary)] hover:underline shrink-0 cursor-pointer"
                  >
                    New request
                  </button>
                </div>
                <div className="px-4 py-3 border-t br-border grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <div className="br-text-muted">Timeline</div>
                    <div className="font-medium br-text-primary mt-0.5">
                      {analysis.timeline_value || 'Missing'}
                    </div>
                  </div>
                  <div>
                    <div className="br-text-muted">Budget</div>
                    <div className="font-medium br-text-primary mt-0.5">
                      {analysis.budget_value || 'Missing'}
                    </div>
                  </div>
                </div>
              </section>

              {/* Ambiguities */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold br-text-primary">
                    Ambiguous phrases ({analysis.ambiguities?.length || 0})
                  </h2>
                </div>
                {!analysis.ambiguities?.length ? (
                  <p className="text-xs br-text-muted rounded-xl border border-dashed br-border p-4 text-center">
                    No ambiguous phrases flagged in this version.
                  </p>
                ) : (
                  <div className="br-surface rounded-xl divide-y br-border overflow-hidden">
                    {analysis.ambiguities.map((amb) => (
                      <div key={amb.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold br-text-primary">
                            &ldquo;{amb.original_phrase}&rdquo;
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <StatusBadge label={DISPLAY_PRIORITY[amb.priority] || 'Important'} />
                            <button
                              type="button"
                              onClick={() => openEditAmbiguity(amb)}
                              className="p-1 rounded br-text-muted hover:text-[var(--brand-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                              aria-label="Edit ambiguity"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs br-text-secondary leading-relaxed">{amb.explanation}</p>
                        <div className="text-[11px] font-medium text-[var(--brand-text)] bg-[var(--brand-soft)]/70 rounded-lg px-2.5 py-1.5">
                          Clarify: {amb.clarification_needed}
                        </div>
                        <div className="text-[10.5px] br-text-muted capitalize">Status: {amb.status}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Right Primary Ledger */}
            <div className="xl:col-span-8 space-y-6">
              {/* Requirements List */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold br-text-primary">
                      Requirements ({filteredRequirements.length})
                    </h2>
                    {analysis.project_objective && (
                      <p className="text-xs br-text-muted mt-0.5">
                        Objective: {analysis.project_objective}
                      </p>
                    )}
                  </div>
                  {statusFilter !== 'all' && (
                    <Button size="sm" variant="ghost" onClick={() => setStatusFilter('all')}>
                      Show all ({totalReqs})
                    </Button>
                  )}
                </div>

                {filteredRequirements.length === 0 ? (
                  <EmptyState
                    title="No requirements match this filter"
                    description="Clear the classification filter to inspect all extracted items."
                    actionLabel="Show all"
                    onAction={() => setStatusFilter('all')}
                  />
                ) : (
                  <div className="br-surface rounded-xl divide-y br-border overflow-hidden">
                    {filteredRequirements.map((req) => {
                      const isHumanReviewed =
                        req.review_status === 'approved' || req.review_status === 'rejected';
                      const isSourceVerified =
                        Boolean(req.source_phrase) && req.classification === 'confirmed';
                      const isUnresolved =
                        req.classification === 'unclear' ||
                        req.classification === 'missing' ||
                        req.classification === 'review' ||
                        req.review_status === 'needs_clarification';
                      return (
                      <article key={req.id} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusBadge label={DISPLAY_CLASS[req.classification] || req.classification} dot />
                              <StatusBadge label={DISPLAY_REVIEW[req.review_status] || req.review_status} />
                              <StatusBadge label={isSeededSample ? 'Sample seed' : 'AI-generated'} />
                              {isSourceVerified && <StatusBadge label="Source verified" />}
                              {isHumanReviewed && <StatusBadge label="Human-reviewed" />}
                              {isUnresolved && <StatusBadge label="Unresolved" />}
                              <span className="text-[11px] font-medium br-text-muted pl-0.5">{req.category}</span>
                            </div>
                            <h3 className="text-[15px] font-semibold br-text-primary">{req.title}</h3>
                          </div>
                          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEditRequirement(req)}>
                            Review
                          </Button>
                        </div>

                        <p className="text-[13px] br-text-secondary leading-relaxed">{req.description}</p>

                        {req.source_phrase ? (
                          <div className="flex items-start gap-2 rounded-lg bg-[var(--bg-subtle)]/75 border-l-2 border-l-[var(--brand-primary)] px-3 py-2 text-xs br-text-primary">
                            <Quote className="h-3.5 w-3.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                            <span className="italic">&ldquo;{req.source_phrase}&rdquo;</span>
                          </div>
                        ) : (
                          <div className="text-[11px] br-text-muted italic">
                            No verbatim source phrase in original request.
                          </div>
                        )}

                        <p className="text-xs br-text-muted">
                          <span className="font-medium br-text-secondary">Classification reason:</span> {req.reason}
                        </p>
                      </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Missing Information */}
              <Card className="space-y-4">
                <CardHeader
                  title={`Missing information (${analysis.missing_information?.length || 0})`}
                  subtitle="Unanswered questions prioritized before quoting scope"
                  className="mb-0"
                />
                <div className="flex items-start gap-2 rounded-lg bg-[var(--bg-subtle)]/70 border br-border px-3 py-2 text-[11px] br-text-secondary">
                  <Info className="h-3.5 w-3.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                  <span>Missing information is never the same as explicitly excluded scope.</span>
                </div>
                <div className="space-y-4">
                  {[
                    { key: 'critical', label: 'Critical', items: missingGroups.critical },
                    { key: 'important', label: 'Important', items: missingGroups.important },
                    { key: 'optional', label: 'Optional', items: missingGroups.optional },
                  ].map((group) => (
                    <div key={group.key} className="space-y-2">
                      <div className="br-label-eyebrow">
                        {group.label} ({group.items.length})
                      </div>
                      {group.items.length === 0 ? (
                        <p className="text-xs br-text-muted italic">None flagged.</p>
                      ) : (
                        <div className="divide-y br-border rounded-lg border br-border overflow-hidden">
                          {group.items.map((m) => (
                            <div key={m.id} className="p-3.5 bg-[var(--bg-surface)] space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold br-text-primary">{m.title}</span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <StatusBadge label={group.label} />
                                  <select
                                    aria-label={`Status for ${m.title}`}
                                    value={m.status || 'open'}
                                    onChange={(e) => handleUpdateMissingStatus(m.id, e.target.value)}
                                    className="rounded border br-border bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium br-text-primary focus:border-[var(--brand-primary)] focus:outline-none"
                                  >
                                    <option value="open">Open</option>
                                    <option value="answered">Answered</option>
                                    <option value="deferred">Deferred</option>
                                  </select>
                                </div>
                              </div>
                              <p className="text-xs br-text-muted">{m.description}</p>
                              <p className="text-xs font-medium text-[var(--brand-text)] pt-0.5">
                                Ask client: {m.suggested_question}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </Card>

              {/* Important Decisions */}
              <Card>
                <CardHeader
                  title={`Important decisions (${analysis.important_decisions?.length || 0})`}
                  subtitle="Decisions to resolve before development starts"
                />
                {!analysis.important_decisions?.length ? (
                  <p className="text-xs br-text-muted">No unresolved decisions flagged.</p>
                ) : (
                  <div className="divide-y br-border">
                    {analysis.important_decisions.map((d) => (
                      <div key={d.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold br-text-primary">{d.title}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <StatusBadge label={DISPLAY_PRIORITY[d.priority] || 'Important'} />
                            <select
                              aria-label={`Status for ${d.title}`}
                              value={d.status || 'pending'}
                              onChange={(e) => handleUpdateDecisionStatus(d.id, e.target.value)}
                              className="rounded border br-border bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium br-text-primary focus:border-[var(--brand-primary)] focus:outline-none"
                            >
                              <option value="pending">Pending</option>
                              <option value="resolved">Resolved</option>
                            </select>
                          </div>
                        </div>
                        <p className="text-xs br-text-secondary">{d.description}</p>
                        <p className="text-[11px] br-text-muted">Why it matters: {d.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Additional Extracted Scope Context */}
              <Card>
                <CardHeader
                  title="Additional scope context"
                  subtitle="Categories not mentioned by the client remain honestly marked as not specified"
                  className="mb-1"
                />
                <div>
                  <ScopeContextItem title="Required pages / screens" items={analysis.required_pages} />
                  <ScopeContextItem title="User roles" items={analysis.user_roles} />
                  <ScopeContextItem title="Design preferences" items={analysis.design_preferences} />
                  <ScopeContextItem title="Technical requirements" items={analysis.technical_requirements} />
                  <ScopeContextItem title="Deliverables" items={analysis.deliverables} />
                  <ScopeContextItem title="Client responsibilities" items={analysis.client_responsibilities} />
                  <ScopeContextItem title="Freelancer responsibilities" items={analysis.freelancer_responsibilities} />
                  <ScopeContextItem title="Acceptance criteria" items={analysis.acceptance_criteria} />
                  <ScopeContextItem title="Constraints" items={analysis.constraints} />
                </div>
              </Card>

              {/* Connected Scope Boundaries & Evidence Map Summary */}
              {validationOverview && (
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardHeader
                      title="Scope boundaries & evidence map"
                      subtitle={`Live from Validation & Scope (${validationOverview.evidence_map?.length || 0} mapped items)`}
                      className="mb-0"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={ShieldCheck}
                      iconRight={ArrowRight}
                      onClick={() => navigate(`/projects/${resolvedProjectId}?tab=validation`)}
                    >
                      Open module
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
                    {[
                      { label: 'Confirmed scope', value: validationOverview.summary?.confirmed_scope ?? 0 },
                      { label: 'Unclear scope', value: validationOverview.summary?.unclear_scope ?? 0 },
                      { label: 'Assumptions', value: validationOverview.summary?.proposed_assumptions ?? 0 },
                      { label: 'Excluded', value: validationOverview.summary?.explicitly_excluded ?? 0 },
                    ].map((s) => (
                      <div key={s.label} className="rounded-lg border br-border bg-[var(--bg-subtle)]/45 p-2.5">
                        <div className="text-lg font-bold br-text-primary tabular-nums">{s.value}</div>
                        <div className="text-[11px] br-text-muted">{s.label}</div>
                      </div>
                    ))}
                  </div>
                  {validationOverview.evidence_map?.length > 0 && (
                    <div className="divide-y br-border rounded-lg border br-border overflow-hidden text-xs">
                      {validationOverview.evidence_map.slice(0, 5).map((ev) => (
                        <div key={ev.requirement_id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface)]">
                          <div className="min-w-0 flex-1">
                            <span className="font-medium br-text-primary">{ev.title}</span>
                            {ev.source_phrase && (
                              <span className="block text-[11px] br-text-muted italic truncate">
                                &ldquo;{ev.source_phrase}&rdquo;
                              </span>
                            )}
                          </div>
                          <StatusBadge
                            label={ev.evidence_status === 'verified' ? 'Evidence verified' : 'Evidence unavailable'}
                            dot
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              {/* Connected Project Risks Summary */}
              {understandingOverview && (
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardHeader
                      title={`Project risks (${understandingOverview.risks?.length || 0})`}
                      subtitle="Prioritised from saved Project Understanding data"
                      className="mb-0"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Compass}
                      iconRight={ArrowRight}
                      onClick={() => navigate(`/projects/${resolvedProjectId}?tab=understanding`)}
                    >
                      Open module
                    </Button>
                  </div>
                  {!understandingOverview.risks?.length ? (
                    <p className="text-xs br-text-muted">
                      No risks generated yet. Open Project Understanding to generate a blueprint and risk register.
                    </p>
                  ) : (
                    <div className="divide-y br-border text-xs">
                      {understandingOverview.risks.slice(0, 5).map((risk) => (
                        <div key={risk.id} className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold br-text-primary">{risk.title}</div>
                            <div className="text-[11px] br-text-muted mt-0.5">{risk.category} · Priority score {risk.priority_score}</div>
                          </div>
                          <StatusBadge
                            label={risk.severity ? risk.severity.charAt(0).toUpperCase() + risk.severity.slice(1) : 'Medium'}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </div>
          </div>
        </AnimatedPanel>
      )}

      <ConfirmDialog
        open={confirmAnalyzeOpen}
        onClose={() => setConfirmAnalyzeOpen(false)}
        onConfirm={handleRunAnalysis}
        title="Run a new analysis version?"
        message="This calls your configured AI provider against the locked original client request and saves a new version without deleting previous history."
        confirmLabel="Analyse again"
      />

      <Modal
        open={Boolean(editingReq)}
        onClose={() => setEditingReq(null)}
        title="Review requirement"
        subtitle="AI classifications are never final until reviewed by you."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingReq(null)}>Cancel</Button>
            <Button onClick={handleSaveRequirement} disabled={savingReq}>
              {savingReq ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveRequirement} className="space-y-3.5">
          <FormField label="Title" required>
            <Input
              value={reqForm.title || ''}
              onChange={(e) => setReqForm((f) => ({ ...f, title: e.target.value }))}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Classification">
              <Select
                value={reqForm.classification || 'review'}
                onChange={(e) => setReqForm((f) => ({ ...f, classification: e.target.value }))}
              >
                <option value="confirmed">Confirmed</option>
                <option value="unclear">Unclear</option>
                <option value="missing">Missing</option>
                <option value="review">Review</option>
              </Select>
            </FormField>
            <FormField label="Review status">
              <Select
                value={reqForm.review_status || 'pending_review'}
                onChange={(e) => setReqForm((f) => ({ ...f, review_status: e.target.value }))}
              >
                <option value="pending_review">Needs review</option>
                <option value="approved">Approved</option>
                <option value="needs_clarification">Needs Clarification</option>
                <option value="rejected">Rejected</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Category">
            <Input
              value={reqForm.category || ''}
              onChange={(e) => setReqForm((f) => ({ ...f, category: e.target.value }))}
            />
          </FormField>
          <FormField label="Description">
            <Textarea
              rows={3}
              value={reqForm.description || ''}
              onChange={(e) => setReqForm((f) => ({ ...f, description: e.target.value }))}
            />
          </FormField>
          <FormField label="Classification reason">
            <Textarea
              rows={2}
              value={reqForm.reason || ''}
              onChange={(e) => setReqForm((f) => ({ ...f, reason: e.target.value }))}
            />
          </FormField>
        </form>
      </Modal>

      <Modal
        open={Boolean(editingAmb)}
        onClose={() => setEditingAmb(null)}
        title="Edit ambiguity"
        subtitle={editingAmb ? `"${editingAmb.original_phrase}"` : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingAmb(null)}>Cancel</Button>
            <Button onClick={handleSaveAmbiguity} disabled={savingAmb}>
              {savingAmb ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveAmbiguity} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Priority">
              <Select
                value={ambForm.priority || 'important'}
                onChange={(e) => setAmbForm((f) => ({ ...f, priority: e.target.value }))}
              >
                <option value="critical">Critical</option>
                <option value="important">Important</option>
                <option value="optional">Optional</option>
              </Select>
            </FormField>
            <FormField label="Status">
              <Select
                value={ambForm.status || 'open'}
                onChange={(e) => setAmbForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="open">Open</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Why it is ambiguous">
            <Textarea
              rows={2}
              value={ambForm.explanation || ''}
              onChange={(e) => setAmbForm((f) => ({ ...f, explanation: e.target.value }))}
            />
          </FormField>
          <FormField label="Clarification needed">
            <Textarea
              rows={2}
              value={ambForm.clarification_needed || ''}
              onChange={(e) => setAmbForm((f) => ({ ...f, clarification_needed: e.target.value }))}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
