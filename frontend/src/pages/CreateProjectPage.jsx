import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Save, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PROJECT_CATEGORIES } from '../data/constants';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { FormField, Input, Textarea, Select } from '../components/ui/FormInput';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'];

export default function CreateProjectPage() {
  const navigate = useNavigate();
  const { createProject } = useApp();

  const [form, setForm] = useState({
    project_name: '',
    client_name: '',
    client_email: '',
    client_phone: '',
    category: PROJECT_CATEGORIES[0],
    original_request: '',
    deadline: '',
    estimated_budget: '',
    currency: 'USD',
    additional_notes: '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
    if (submitError) setSubmitError('');
  };

  const validate = () => {
    const next = {};
    if (form.project_name.trim().length < 2) {
      next.project_name = 'Enter a project name (at least 2 characters).';
    }
    if (!form.client_name.trim()) {
      next.client_name = 'Enter a client name or reference.';
    }
    if (form.client_email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.client_email.trim())) {
      next.client_email = 'Enter a valid email address or leave this blank.';
    }
    if (form.original_request.trim().length < 20) {
      next.original_request = 'Include at least 20 characters of the original client request.';
    }
    if (
      form.estimated_budget !== '' &&
      (Number.isNaN(Number(form.estimated_budget)) || Number(form.estimated_budget) < 0)
    ) {
      next.estimated_budget = 'Estimated budget must be zero or greater.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const created = await createProject({
        project_name: form.project_name.trim(),
        client_name: form.client_name.trim(),
        client_email: form.client_email.trim() || null,
        client_phone: form.client_phone.trim() || null,
        category: form.category,
        original_request: form.original_request.trim(),
        deadline: form.deadline || null,
        estimated_budget:
          form.estimated_budget !== '' ? Number(form.estimated_budget).toFixed(2) : null,
        currency: form.currency,
        additional_notes: form.additional_notes.trim() || null,
      });
      navigate(`/projects/${created.id}`);
    } catch (err) {
      setSubmitError(err.message || 'Unable to save project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b br-border">
        <div>
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="inline-flex items-center gap-1.5 text-xs font-medium br-text-muted hover:text-[var(--brand-primary)] mb-2 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to projects
          </button>
          <h1 className="br-editorial-heading text-4xl br-text-primary">New project intake</h1>
          <p className="text-sm br-text-muted mt-1">
            Capture what the client actually asked for before any interpretation begins.
          </p>
        </div>
      </header>

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-xs font-medium text-[#B42318]"
        >
          {submitError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-6" noValidate>
          <Card className="space-y-4">
            <div className="pb-3 border-b br-border">
              <div className="br-label-eyebrow">Step 01</div>
              <h2 className="text-base font-semibold br-text-primary mt-0.5">Project details</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Project name" required error={errors.project_name} className="md:col-span-2">
                <Input
                  placeholder="e.g., Northstar Dental Booking Portal"
                  value={form.project_name}
                  onChange={(e) => updateField('project_name', e.target.value)}
                />
              </FormField>
              <FormField label="Client name or reference" required error={errors.client_name}>
                <Input
                  placeholder="e.g., Northstar Dental Clinic"
                  value={form.client_name}
                  onChange={(e) => updateField('client_name', e.target.value)}
                />
              </FormField>
              <FormField label="Client email (optional)" error={errors.client_email}>
                <Input
                  type="email"
                  placeholder="client@company.com"
                  value={form.client_email}
                  onChange={(e) => updateField('client_email', e.target.value)}
                />
              </FormField>
              <FormField label="Client WhatsApp phone (optional)" hint="With country code, e.g. +919876543210">
                <Input
                  type="tel"
                  placeholder="+919876543210"
                  value={form.client_phone}
                  onChange={(e) => updateField('client_phone', e.target.value)}
                />
              </FormField>
              <FormField label="Category">
                <Select value={form.category} onChange={(e) => updateField('category', e.target.value)}>
                  {PROJECT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="pb-3 border-b br-border flex items-center justify-between gap-2">
              <div>
                <div className="br-label-eyebrow">Step 02</div>
                <h2 className="text-base font-semibold br-text-primary mt-0.5">Original client request</h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium br-text-muted">
                <Lock className="h-3 w-3" /> Preserved verbatim
              </span>
            </div>
            <FormField
              required
              error={errors.original_request}
              hint="Paste emails, WhatsApp notes, or discovery summaries exactly as sent."
            >
              <Textarea
                rows={8}
                placeholder="Example: Build a modern e-commerce website quickly. It should have payment options, user login and an admin panel..."
                value={form.original_request}
                onChange={(e) => updateField('original_request', e.target.value)}
              />
            </FormField>
            <div className="text-[11px] br-text-muted tabular-nums">
              {form.original_request.length} characters
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="pb-3 border-b br-border">
              <div className="br-label-eyebrow">Step 03 · Optional</div>
              <h2 className="text-base font-semibold br-text-primary mt-0.5">Planning notes</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Expected deadline">
                <Input
                  type="date"
                  value={form.deadline}
                  onChange={(e) => updateField('deadline', e.target.value)}
                />
              </FormField>
              <FormField label="Estimated budget" error={errors.estimated_budget}>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Optional"
                  value={form.estimated_budget}
                  onChange={(e) => updateField('estimated_budget', e.target.value)}
                />
              </FormField>
              <FormField label="Currency">
                <Select value={form.currency} onChange={(e) => updateField('currency', e.target.value)}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Internal notes" className="sm:col-span-3">
                <Textarea
                  rows={3}
                  placeholder="Context for yourself (editable later)..."
                  value={form.additional_notes}
                  onChange={(e) => updateField('additional_notes', e.target.value)}
                />
              </FormField>
            </div>
          </Card>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => navigate('/projects')} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" icon={Save} size="lg" disabled={submitting}>
              {submitting ? 'Saving project...' : 'Save project'}
            </Button>
          </div>
        </form>

        {/* Right guidance column */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <div className="rounded-xl border br-border bg-[var(--bg-sidebar)] p-5 space-y-4">
            <div className="br-label-eyebrow">Why BriefReady locks your source text</div>
            <p className="text-xs br-text-secondary leading-relaxed">
              Projects drift when nobody remembers what the client originally asked for. Your raw request is saved separately and cannot be silently overwritten by ordinary edits or future AI analysis.
            </p>
            <ul className="space-y-2.5 text-xs br-text-secondary">
              {[
                'Confirmed items must quote exact client words',
                'Vague terms like "modern" or "quickly" are flagged',
                'Missing details are never guessed or invented',
              ].map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
