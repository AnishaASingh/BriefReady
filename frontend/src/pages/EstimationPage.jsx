import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calculator,
  Sparkles,
  AlertTriangle,
  History,
  Info,
  FolderKanban,
  Save,
  Pencil,
  Trash2,
  Download,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { estimationService } from '../api/services';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, Input, Select, Textarea } from '../components/ui/FormInput';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';

const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD'];

function formatMoney(amount, currency) {
  if (amount === null || amount === undefined || amount === '') return 'Rate not set';
  const num = Number(amount);
  if (Number.isNaN(num)) return 'Rate not set';
  return `${currency} ${num.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function EstimationPage({ embeddedProjectId = null, embeddedProject = null }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { projects, projectsLoading, activeProjectId, setActiveProjectId, addToast } = useApp();

  const resolvedProjectId = embeddedProjectId
    ? Number(embeddedProjectId)
    : Number(searchParams.get('projectId')) || activeProjectId || projects[0]?.id || null;

  const selectedProject =
    embeddedProject || projects.find((p) => p.id === resolvedProjectId) || null;

  const [history, setHistory] = useState([]);
  const [estimation, setEstimation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Generation params
  const [genForm, setGenForm] = useState({
    currency: 'INR',
    hourly_rate: '',
    hours_per_day: '6',
    contingency_percent: '20',
  });

  // Manual adjust modal
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustModules, setAdjustModules] = useState([]);
  const [adjustRate, setAdjustRate] = useState('');
  const [adjustHpd, setAdjustHpd] = useState('6');
  const [adjustCont, setAdjustCont] = useState('20');
  const [adjustNote, setAdjustNote] = useState('');
  const [savingAdjust, setSavingAdjust] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadAll = useCallback(async (projectId, preferredId = null) => {
    if (!projectId) {
      setHistory([]);
      setEstimation(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const list = await estimationService.list(projectId);
      setHistory(list || []);
      const targetId =
        preferredId && list.some((i) => i.id === preferredId)
          ? preferredId
          : list[0]?.id ?? null;
      if (targetId) {
        const detail = await estimationService.getById(projectId, targetId);
        setEstimation(detail);
      } else {
        setEstimation(null);
      }
    } catch (err) {
      setError(err.message || 'Could not load project estimations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedProject?.currency) {
      setGenForm((f) => ({ ...f, currency: selectedProject.currency }));
    }
    loadAll(resolvedProjectId);
  }, [resolvedProjectId, selectedProject?.currency, loadAll]);

  const handleGenerate = async () => {
    if (!resolvedProjectId || generating) return;
    const hpd = Number(genForm.hours_per_day);
    const cont = Number(genForm.contingency_percent);
    if (Number.isNaN(hpd) || hpd <= 0 || hpd > 16) {
      addToast('Hours per day must be between 0.5 and 16.', 'warning');
      return;
    }
    if (Number.isNaN(cont) || cont < 0 || cont > 100) {
      addToast('Contingency must be between 0% and 100%.', 'warning');
      return;
    }
    setGenerating(true);
    setError('');
    try {
      const created = await estimationService.generate(resolvedProjectId, {
        currency: genForm.currency,
        hourly_rate: genForm.hourly_rate === '' ? null : Number(genForm.hourly_rate).toFixed(2),
        hours_per_day: hpd.toFixed(2),
        contingency_percent: cont.toFixed(2),
      });
      await loadAll(resolvedProjectId, created.id);
      addToast(`Indicative estimate v${created.estimation_version} saved.`, 'success');
    } catch (err) {
      setError(err.message || 'Could not generate estimation.');
    } finally {
      setGenerating(false);
    }
  };

  const openAdjustModal = () => {
    if (!estimation) return;
    setAdjustModules(
      (estimation.modules || []).map((m) => ({
        module_name: m.module_name,
        hours_expected: String(m.hours_expected),
      }))
    );
    setAdjustRate(estimation.hourly_rate ?? '');
    setAdjustHpd(String(estimation.hours_per_day));
    setAdjustCont(String(estimation.contingency_percent));
    setAdjustNote(estimation.adjustment_note || '');
    setAdjustOpen(true);
  };

  const handleSaveAdjust = async () => {
    if (!estimation) return;
    setSavingAdjust(true);
    try {
      const updated = await estimationService.adjust(resolvedProjectId, estimation.id, {
        hourly_rate: adjustRate === '' ? null : Number(adjustRate).toFixed(2),
        hours_per_day: Number(adjustHpd).toFixed(2),
        contingency_percent: Number(adjustCont).toFixed(2),
        module_adjustments: adjustModules.map((m) => ({
          module_name: m.module_name,
          hours_expected: Number(m.hours_expected || 0).toFixed(2),
        })),
        adjustment_note: adjustNote.trim() || null,
      });
      setEstimation(updated);
      setAdjustOpen(false);
      await loadAll(resolvedProjectId, updated.id);
      addToast('Manual estimation adjustments saved.', 'success');
    } catch (err) {
      addToast(err.message || 'Could not save adjustments.', 'warning');
    } finally {
      setSavingAdjust(false);
    }
  };

  const handleDelete = async () => {
    if (!estimation) return;
    try {
      await estimationService.remove(resolvedProjectId, estimation.id);
      await loadAll(resolvedProjectId);
      addToast('Estimation version deleted.', 'info');
    } catch (err) {
      addToast(err.message || 'Could not delete estimation.', 'warning');
    }
  };

  const handleExportCsv = async () => {
    if (!estimation) return;
    try {
      const { blob, filename } = await estimationService.exportCsv(resolvedProjectId, estimation.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      addToast('Estimation CSV exported.', 'success');
    } catch (err) {
      addToast(err.message || 'Could not export estimation CSV.', 'warning');
    }
  };

  if (!embeddedProjectId && projectsLoading && projects.length === 0) {
    return <LoadingState label="Loading projects..." />;
  }

  if (!selectedProject) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No project selected"
        description="Create a project first to generate indicative effort, timeline, and cost estimates."
        actionLabel="Create project"
        onAction={() => navigate('/projects/new')}
      />
    );
  }

  const chartData = (estimation?.modules || []).map((m) => ({
    name: m.module_name.length > 16 ? `${m.module_name.slice(0, 16)}…` : m.module_name,
    Low: m.hours_low,
    Expected: m.hours_expected,
    High: m.hours_high,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${embeddedProjectId ? '' : 'pb-5 border-b br-border'}`}>
        <div className="space-y-1 min-w-0">
          {!embeddedProjectId && (
            <div className="br-label-eyebrow">Advanced Estimation · Transparent Effort &amp; Range</div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className={embeddedProjectId ? 'text-xl font-bold tracking-tight br-text-primary' : 'br-editorial-heading text-4xl br-text-primary'}>
              Project Estimation
            </h1>
            {estimation && <StatusBadge label={`v${estimation.estimation_version}`} />}
            {estimation?.is_manually_adjusted && <StatusBadge label="Manually adjusted" dashed />}
          </div>
          <p className="text-xs br-text-muted">
            {selectedProject.project_name} · Bottom-up indicative effort, duration, and approximate cost from structured requirements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!embeddedProjectId && projects.length > 0 && (
            <Select
              aria-label="Select project"
              value={resolvedProjectId || ''}
              onChange={(e) => setActiveProjectId(Number(e.target.value))}
              className="w-56"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_code} · {p.project_name}
                </option>
              ))}
            </Select>
          )}
          {history.length > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border br-border bg-[var(--bg-surface)] px-2.5">
              <History className="h-3.5 w-3.5 br-text-muted" />
              <select
                aria-label="Estimation version"
                value={estimation?.id || ''}
                onChange={async (e) => {
                  const id = Number(e.target.value);
                  setEstimation(await estimationService.getById(resolvedProjectId, id));
                }}
                className="bg-transparent py-2 text-xs font-medium br-text-primary focus:outline-none"
              >
                {history.map((h) => (
                  <option key={h.id} value={h.id}>
                    v{h.estimation_version} · {h.total_hours_expected}h · {formatDateTime(h.created_at)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Indicative Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-[#FEDF89] bg-[#FFFAEB]/70 dark:bg-amber-500/10 dark:border-amber-500/30 px-4 py-3 text-xs text-[#93370D] dark:text-amber-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#B54708]" />
        <span>
          <strong>Indicative Estimate Only.</strong> Effort, duration, and cost ranges are transparent planning guides derived from saved requirements — not guaranteed prices or binding delivery deadlines. Missing information is excluded from baseline hours.
        </span>
      </div>

      {/* Generation Controls */}
      <Card>
        <CardHeader
          title="Estimation parameters"
          subtitle="Leave hourly rate blank if you prefer hours & duration only (no rate is ever invented)."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <FormField label="Currency">
            <Select
              value={genForm.currency}
              onChange={(e) => setGenForm((f) => ({ ...f, currency: e.target.value }))}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Hourly rate (optional)">
            <Input
              type="number"
              min="0"
              step="1"
              placeholder="e.g., 1200"
              value={genForm.hourly_rate}
              onChange={(e) => setGenForm((f) => ({ ...f, hourly_rate: e.target.value }))}
            />
          </FormField>
          <FormField label="Hours / working day">
            <Input
              type="number"
              min="1"
              max="16"
              step="0.5"
              value={genForm.hours_per_day}
              onChange={(e) => setGenForm((f) => ({ ...f, hours_per_day: e.target.value }))}
            />
          </FormField>
          <FormField label="Contingency buffer (%)">
            <Input
              type="number"
              min="0"
              max="100"
              step="1"
              value={genForm.contingency_percent}
              onChange={(e) => setGenForm((f) => ({ ...f, contingency_percent: e.target.value }))}
            />
          </FormField>
          <Button icon={Sparkles} disabled={generating} onClick={handleGenerate} className="w-full">
            {generating ? 'Calculating...' : estimation ? 'New estimate' : 'Generate estimate'}
          </Button>
        </div>
      </Card>

      {error && (
        <ErrorState title="Estimation unavailable" message={error} onRetry={() => loadAll(resolvedProjectId)} />
      )}

      {loading ? (
        <LoadingState label="Loading saved estimations..." />
      ) : !estimation ? (
        <EmptyState
          icon={Calculator}
          title="No estimation generated yet"
          description="Set your optional hourly rate, pace, and contingency buffer above, then click Generate estimate to calculate a transparent module-wise breakdown from your requirements."
          actionLabel="Generate estimate"
          onAction={handleGenerate}
        />
      ) : (
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <section className="br-surface rounded-xl overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x br-border">
              <div className="px-5 py-4">
                <div className="br-label-eyebrow">Effort (expected)</div>
                <div className="text-2xl font-bold font-mono br-text-primary tabular-nums mt-1.5">
                  {Number(estimation.total_hours_expected).toFixed(0)}h
                </div>
                <div className="text-[11px] br-text-muted mt-1">
                  Range: {Number(estimation.total_hours_low).toFixed(0)}–{Number(estimation.total_hours_high).toFixed(0)}h
                </div>
              </div>
              <div className="px-5 py-4">
                <div className="br-label-eyebrow">Duration (days)</div>
                <div className="text-2xl font-bold font-mono br-text-primary tabular-nums mt-1.5">
                  {estimation.duration_days_expected}d
                </div>
                <div className="text-[11px] br-text-muted mt-1">
                  Range: {estimation.duration_days_low}–{estimation.duration_days_high} working days
                </div>
              </div>
              <div className="px-5 py-4">
                <div className="br-label-eyebrow">Approx. cost</div>
                <div className="text-xl font-bold font-mono br-text-primary tabular-nums mt-1.5">
                  {formatMoney(estimation.cost_expected, estimation.currency)}
                </div>
                <div className="text-[11px] br-text-muted mt-1">
                  {estimation.cost_low != null
                    ? `${formatMoney(estimation.cost_low, estimation.currency)} – ${formatMoney(estimation.cost_high, estimation.currency)}`
                    : 'Enter hourly rate to compute'}
                </div>
              </div>
              <div className="px-5 py-4">
                <div className="br-label-eyebrow">Complexity</div>
                <div className="mt-2">
                  <StatusBadge label={estimation.overall_complexity} dot />
                </div>
                <div className="text-[11px] br-text-muted mt-2">
                  {estimation.modules.length} module(s)
                </div>
              </div>
              <div className="px-5 py-4">
                <div className="br-label-eyebrow">Uncertainty</div>
                <div className="mt-2">
                  <StatusBadge label={`${estimation.uncertainty_level} uncertainty`} dot />
                </div>
                <div className="text-[11px] br-text-muted mt-2">
                  +{Number(estimation.contingency_percent).toFixed(0)}% buffer
                </div>
              </div>
            </div>
          </section>

          {/* Actions row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs br-text-muted">
              Saved {formatDateTime(estimation.created_at)}
              {estimation.adjustment_note ? ` · Adjustment note: "${estimation.adjustment_note}"` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" icon={Download} onClick={handleExportCsv}>
                Export CSV
              </Button>
              <Button size="sm" variant="secondary" icon={Pencil} onClick={openAdjustModal}>
                Adjust manually
              </Button>
              <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDeleteOpen(true)}>
                Delete version
              </Button>
            </div>
          </div>

          {/* Unconfirmed / Missing warnings */}
          {estimation.unconfirmed_warnings?.length > 0 && (
            <div className="rounded-xl border border-[#FEDF89] bg-[#FFFAEB] dark:bg-amber-500/10 p-4 space-y-2 text-xs text-[#93370D] dark:text-amber-200">
              <div className="font-semibold flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#B54708]" />
                Missing &amp; unconfirmed items excluded from confirmed assumptions
              </div>
              <ul className="list-disc pl-5 space-y-1">
                {estimation.unconfirmed_warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Chart + High effort */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <Card className="xl:col-span-7">
              <CardHeader
                title="Module-wise effort range (hours)"
                subtitle="Low, expected, and high estimates before contingency"
              />
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DB" />
                    <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#667085' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#667085' }} />
                    <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E5E2DB', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="Low" fill="#A5B4FC" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Expected" fill="#3730A3" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="High" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="xl:col-span-5 space-y-3">
              <CardHeader
                title={`High-effort requirements (${estimation.high_effort_items.length})`}
                subtitle="Items driving the largest share of effort (≥18h)"
              />
              {estimation.high_effort_items.length === 0 ? (
                <p className="text-xs br-text-muted">No single requirement crossed the 18-hour threshold.</p>
              ) : (
                <ul className="divide-y br-border text-xs">
                  {estimation.high_effort_items.map((item, i) => (
                    <li key={i} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold br-text-primary">{item.title}</span>
                        <span className="font-mono font-semibold text-[#B54708] shrink-0">
                          {item.hours_expected}h
                        </span>
                      </div>
                      <p className="text-[11px] br-text-muted">{item.basis}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Module Breakdown Table */}
          <Card padding="p-0" className="overflow-hidden">
            <div className="px-5 py-4 border-b br-border">
              <h2 className="text-sm font-semibold br-text-primary">Module-wise breakdown</h2>
              <p className="text-xs br-text-muted mt-0.5">{estimation.methodology_note}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[var(--bg-subtle)]/60 border-b br-border br-text-muted text-left">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Module</th>
                    <th className="px-3 py-3 font-semibold">Items</th>
                    <th className="px-3 py-3 font-semibold">Complexity</th>
                    <th className="px-3 py-3 font-semibold text-right">Low</th>
                    <th className="px-3 py-3 font-semibold text-right">Expected</th>
                    <th className="px-3 py-3 font-semibold text-right">High</th>
                    <th className="px-5 py-3 font-semibold text-right">Approx. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y br-border">
                  {estimation.modules.map((m) => (
                    <tr key={m.module_name} className="hover:bg-[var(--bg-subtle)]/40">
                      <td className="px-5 py-3 font-medium br-text-primary">
                        {m.module_name}
                        {m.is_manually_adjusted && (
                          <span className="ml-2 text-[10px] text-[var(--brand-text)] font-mono">(adjusted)</span>
                        )}
                      </td>
                      <td className="px-3 py-3 tabular-nums br-text-secondary">{m.item_count}</td>
                      <td className="px-3 py-3"><StatusBadge label={m.complexity} /></td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums br-text-muted">{m.hours_low}h</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold br-text-primary">{m.hours_expected}h</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums br-text-muted">{m.hours_high}h</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums br-text-secondary">
                        {formatMoney(m.cost_expected, estimation.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Assumptions */}
          <Card>
            <CardHeader title="Estimation assumptions" subtitle="Explicit planning basis used for this version" />
            <ul className="list-disc pl-5 space-y-1.5 text-xs br-text-secondary">
              {estimation.assumptions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {/* Manual Adjustment Modal */}
      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Manually adjust estimate"
        subtitle="Override module hours, rate, pace, or contingency — saved transparently as manually adjusted."
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustOpen(false)}>Cancel</Button>
            <Button icon={Save} disabled={savingAdjust} onClick={handleSaveAdjust}>
              {savingAdjust ? 'Saving...' : 'Save adjustments'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <FormField label={`Rate (${estimation?.currency || 'USD'}/h)`}>
              <Input
                type="number"
                min="0"
                step="1"
                value={adjustRate}
                onChange={(e) => setAdjustRate(e.target.value)}
              />
            </FormField>
            <FormField label="Hours / day">
              <Input
                type="number"
                min="1"
                max="16"
                step="0.5"
                value={adjustHpd}
                onChange={(e) => setAdjustHpd(e.target.value)}
              />
            </FormField>
            <FormField label="Contingency (%)">
              <Input
                type="number"
                min="0"
                max="100"
                step="1"
                value={adjustCont}
                onChange={(e) => setAdjustCont(e.target.value)}
              />
            </FormField>
          </div>

          <div className="space-y-2">
            <div className="br-label-eyebrow">Module expected hours</div>
            {adjustModules.map((m, idx) => (
              <div key={m.module_name} className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium br-text-primary truncate">{m.module_name}</span>
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  className="w-28 text-right font-mono"
                  value={m.hours_expected}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAdjustModules((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, hours_expected: val } : row))
                    );
                  }}
                />
              </div>
            ))}
          </div>

          <FormField label="Adjustment reason / note">
            <Textarea
              rows={2}
              placeholder="Explain why you adjusted these hours..."
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete this estimation version?"
        message="This permanently removes this saved estimation snapshot."
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
