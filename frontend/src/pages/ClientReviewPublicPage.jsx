import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Clock, Save, Send, CheckCircle2, AlertTriangle, Shield } from 'lucide-react';
import { clientReviewService } from '../api/services';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Textarea } from '../components/ui/FormInput';
import { LoadingState } from '../components/ui/States';

const SECTION_DEFS = [
  {
    key: 'important_decision',
    title: '1. Important Decisions',
    subtitle: 'These choices shape the core scope, timeline, or integrations of your project.',
  },
  {
    key: 'recommended_default',
    title: '2. Recommended Defaults',
    subtitle: 'Suggestions to keep things moving smoothly — accept or choose a different option.',
  },
  {
    key: 'optional_preference',
    title: '3. Optional Preferences',
    subtitle: 'Lower-impact choices you can include now or skip for later.',
  },
];

export default function ClientReviewPublicPage() {
  const { token } = useParams();
  const [review, setReview] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null); // { status, message }
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type, message }

  const hydrateAnswers = (data) => {
    const map = {};
    (data.decisions || []).forEach((d) => {
      if (d.response) {
        map[d.public_key] = {
          decision_key: d.public_key,
          response_type: d.response.response_type,
          selected_option: d.response.selected_option || '',
          custom_response: d.response.custom_response || '',
          client_comment: d.response.client_comment || '',
        };
      }
    });
    setAnswers(map);
  };

  const loadReview = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    try {
      const data = await clientReviewService.getPublic(token);
      setReview(data);
      hydrateAnswers(data);
    } catch (err) {
      setErrorState({ status: err.status, message: err.message });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadReview();
  }, [loadReview]);

  const setDecisionAnswer = (key, patch) => {
    setFeedback(null);
    setAnswers((prev) => ({
      ...prev,
      [key]: {
        decision_key: key,
        response_type: prev[key]?.response_type || 'accepted',
        selected_option: prev[key]?.selected_option || '',
        custom_response: prev[key]?.custom_response || '',
        client_comment: prev[key]?.client_comment || '',
        ...patch,
      },
    }));
  };

  const buildPayloadList = () =>
    Object.values(answers).map((a) => ({
      decision_key: a.decision_key,
      response_type: a.response_type,
      selected_option: a.selected_option || null,
      custom_response: a.custom_response || null,
      client_comment: a.client_comment || null,
    }));

  const handleSaveProgress = async () => {
    const list = buildPayloadList();
    if (list.length === 0) {
      setFeedback({ type: 'info', message: 'Respond to at least one question before saving progress.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await clientReviewService.savePublicResponses(token, list);
      setReview(updated);
      hydrateAnswers(updated);
      setFeedback({ type: 'success', message: 'Your progress has been saved. You can safely return using this link.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not save progress.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    const missingRequired = (review?.decisions || []).filter(
      (d) => d.is_required && !answers[d.public_key]
    );
    if (missingRequired.length > 0) {
      setFeedback({
        type: 'error',
        message: `Please answer or defer ${missingRequired.length} required decision${missingRequired.length === 1 ? '' : 's'} before submitting.`,
      });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const result = await clientReviewService.submitPublicReview(token, buildPayloadList());
      setReview((prev) => ({ ...prev, status: result.status, submitted_at: result.submitted_at, counts: result.counts }));
      setFeedback({ type: 'success', message: result.message });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not submit review.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center px-6">
        <div className="w-full max-w-md">
          <LoadingState label="Opening your secure review link..." />
        </div>
      </div>
    );
  }

  if (errorState) {
    const isGone = errorState.status === 410;
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col items-center justify-center px-6 text-center">
        <BrandLogo />
        <div className="br-surface rounded-2xl p-8 max-w-md w-full mt-8 space-y-3">
          <div className="h-11 w-11 rounded-full bg-[#FFFAEB] text-[#B54708] flex items-center justify-center mx-auto">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="br-editorial-heading text-3xl br-text-primary">
            {isGone ? 'Link unavailable' : 'Invalid review link'}
          </h1>
          <p className="text-sm br-text-secondary leading-relaxed">{errorState.message}</p>
          <p className="text-xs br-text-muted pt-2">
            Please contact your freelancer if you need a fresh link.
          </p>
        </div>
      </div>
    );
  }

  if (review?.status === 'submitted') {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col items-center justify-center px-6 text-center">
        <BrandLogo />
        <div className="br-surface rounded-2xl p-8 max-w-lg w-full mt-8 space-y-4">
          <div className="h-12 w-12 rounded-full bg-[#ECFDF3] text-[#067647] flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="br-editorial-heading text-4xl br-text-primary">Review submitted</h1>
          <p className="text-sm br-text-secondary leading-relaxed">
            Thank you for responding to <strong>{review.project_name}</strong>. Your answers have been recorded for review before the project brief is prepared.
          </p>
          <div className="flex justify-center gap-4 text-xs br-text-muted pt-2 border-t br-border">
            <span>{review.counts.answered} answered</span>
            <span>·</span>
            <span>{review.counts.deferred} deferred</span>
          </div>
        </div>
      </div>
    );
  }

  const totalCount = review?.decisions?.length || 0;
  const completedCount = Object.keys(answers).length;
  const progressPct = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      {/* Minimal serene header */}
      <header className="sticky top-0 z-20 border-b br-border bg-[var(--bg-canvas)]/95 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo />
          <div className="flex items-center gap-3 text-xs">
            <span className="br-text-muted tabular-nums">
              {completedCount} / {totalCount} responded
            </span>
            <div className="hidden sm:block w-24 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
              <div
                className="h-full bg-[var(--brand-primary)] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Intro */}
        <section className="space-y-2.5 pb-6 border-b br-border">
          <div className="br-label-eyebrow">{review.project_name}</div>
          <h1 className="br-editorial-heading text-4xl br-text-primary leading-tight">
            {review.title}
          </h1>
          <p className="text-sm br-text-secondary leading-relaxed max-w-2xl">
            {review.intro_message}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] br-text-muted">
            <span>No login needed</span>
            <span>·</span>
            <span>Save progress anytime</span>
            <span>·</span>
            <span>Defer anything you&rsquo;re unsure about</span>
            {review.expires_at && (
              <>
                <span>·</span>
                <span>
                  Link expires{' '}
                  {new Date(review.expires_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </>
            )}
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.type === 'success'
                ? 'border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]'
                : feedback.type === 'error'
                ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                : 'br-border bg-[var(--bg-sidebar)] br-text-secondary'
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* 3 Clear Sections */}
        {SECTION_DEFS.map((section) => {
          const items = (review.decisions || []).filter((d) => d.category === section.key);
          if (items.length === 0) return null;
          return (
            <section key={section.key} className="space-y-4">
              <div>
                <h2 className="text-base font-bold br-text-primary">{section.title}</h2>
                <p className="text-xs br-text-muted mt-0.5">{section.subtitle}</p>
              </div>

              <div className="space-y-4">
                {items.map((d) => {
                  const ans = answers[d.public_key] || {};
                  return (
                    <article key={d.public_key} className="br-surface rounded-xl p-5 space-y-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-medium br-text-muted">
                            {d.is_required ? 'Required decision' : 'Optional'}
                          </span>
                          {ans.response_type && (
                            <StatusBadge
                              label={
                                ans.response_type === 'accepted'
                                  ? 'Accepted'
                                  : ans.response_type === 'changed'
                                  ? 'Changed'
                                  : 'Deferred'
                              }
                              dot
                            />
                          )}
                        </div>
                        <h3 className="text-[15px] font-semibold br-text-primary leading-snug">
                          {d.question}
                        </h3>
                        <p className="text-xs br-text-secondary leading-relaxed">
                          {d.plain_explanation}
                        </p>
                        <p className="text-[11px] br-text-muted">
                          <strong>Why this matters:</strong> {d.why_it_matters}
                        </p>
                      </div>

                      {d.recommended_option && (
                        <div className="rounded-lg bg-[var(--brand-soft)]/60 border border-[var(--brand-soft-border)] px-3.5 py-2.5 text-xs text-[var(--brand-text)] space-y-0.5">
                          <div className="font-semibold">Suggested option: {d.recommended_option}</div>
                          {d.recommendation_explanation && (
                            <div className="opacity-90">{d.recommendation_explanation}</div>
                          )}
                        </div>
                      )}

                      {/* Options */}
                      {d.options?.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {d.options.map((opt) => {
                            const selected = ans.selected_option === opt;
                            const isRec = d.recommended_option === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setDecisionAnswer(d.public_key, {
                                    response_type: isRec ? 'accepted' : 'changed',
                                    selected_option: opt,
                                  })
                                }
                                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                                    : 'br-border bg-[var(--bg-surface)] br-text-primary hover:border-[var(--brand-primary)]'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Action quick buttons */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {d.recommended_option && (
                          <Button
                            size="sm"
                            variant={ans.response_type === 'accepted' ? 'success' : 'secondary'}
                            icon={Check}
                            onClick={() =>
                              setDecisionAnswer(d.public_key, {
                                response_type: 'accepted',
                                selected_option: d.recommended_option,
                              })
                            }
                          >
                            Accept suggestion
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={ans.response_type === 'deferred' ? 'subtle' : 'ghost'}
                          icon={Clock}
                          onClick={() =>
                            setDecisionAnswer(d.public_key, {
                              response_type: 'deferred',
                              selected_option: '',
                            })
                          }
                        >
                          Defer for now
                        </Button>
                      </div>

                      {/* Custom answer & optional comment */}
                      <div className="grid grid-cols-1 gap-2.5 pt-2 border-t br-border">
                        <Textarea
                          rows={2}
                          placeholder="Custom answer (if none of the options fit)..."
                          value={ans.custom_response || ''}
                          onChange={(e) =>
                            setDecisionAnswer(d.public_key, {
                              response_type: e.target.value.trim() ? 'changed' : ans.response_type || 'changed',
                              custom_response: e.target.value,
                            })
                          }
                        />
                        <input
                          type="text"
                          placeholder="Optional comment for your freelancer..."
                          value={ans.client_comment || ''}
                          onChange={(e) =>
                            setDecisionAnswer(d.public_key, { client_comment: e.target.value })
                          }
                          className="w-full rounded-lg border br-border bg-[var(--bg-surface)] px-3 py-2 text-xs br-text-primary placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}

        {/* Sticky submit footer */}
        <div className="br-surface rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-[11px] br-text-muted inline-flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
            Submitting records your preferences — it is not a legal contract.
          </span>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto">
            <Button className="w-full sm:w-auto" variant="secondary" icon={Save} disabled={saving || submitting} onClick={handleSaveProgress}>
              {saving ? 'Saving...' : 'Save progress'}
            </Button>
            <Button className="w-full sm:w-auto" icon={Send} disabled={saving || submitting} onClick={handleSubmit}>
              {submitting ? 'Submitting...' : 'Submit review'}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
