import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BrainCircuit,
  ShieldCheck,
  Compass,
  Inbox,
  FileCheck2,
  GitCompareArrows,
  BarChart3,
  Globe2,
  Mail,
  Lock,
  Quote,
  CheckCircle2,
  AlertTriangle,
  Menu,
  X,
  FolderKanban,
  FileText,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Button } from '../components/ui/Button';
import { StaggerGroup, StaggerItem } from '../components/ui/MotionPrimitives';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Submit Project Request',
    description: 'Enter the original client request verbatim and keep it locked read-only as the permanent source of truth.',
    icon: FolderKanban,
  },
  {
    step: '02',
    title: 'AI Requirement Analysis',
    description: 'Extract and organise project requirements using live AI in English, Hindi, or Marathi.',
    icon: BrainCircuit,
  },
  {
    step: '03',
    title: 'Validate Requirements',
    description: 'Identify confirmed, unclear, missing and review-needed information backed by verbatim source quotes.',
    icon: ShieldCheck,
  },
  {
    step: '04',
    title: 'Detect Scope and Risks',
    description: 'Identify ambiguities, missing decisions, scope boundaries and prioritised project risks.',
    icon: Compass,
  },
  {
    step: '05',
    title: 'Generate Project Brief',
    description: 'Create an organised, versioned project brief and structured checklist ready for sign-off.',
    icon: FileText,
  },
  {
    step: '06',
    title: 'Client Review and Approval',
    description: 'Allow clients to review requirements via secure links and submit accept, change, or defer decisions.',
    icon: Inbox,
  },
  {
    step: '07',
    title: 'Manage Scope Changes',
    description: 'Track requested additions, modifications and removals with impact analysis against approved baselines.',
    icon: GitCompareArrows,
  },
  {
    step: '08',
    title: 'Monitor Project Readiness',
    description: 'View project clarity, risks, open decisions, indicative estimates and exportable reports.',
    icon: BarChart3,
  },
];

const FEATURES = [
  {
    title: 'Requirement Intelligence',
    description: 'Extracts confirmed, unclear, missing, and review-needed items with verbatim source checks.',
    icon: BrainCircuit,
  },
  {
    title: 'Validation & Scope Boundaries',
    description: 'Audit evidence phrases and classify confirmed scope, assumptions, and explicit exclusions.',
    icon: ShieldCheck,
  },
  {
    title: 'Project Understanding & Risks',
    description: 'Generates screen blueprints, user journeys, and impact-prioritised risks linked to requirements.',
    icon: Compass,
  },
  {
    title: 'Client Review Portal',
    description: 'Secure expiring links where clients accept, adjust, or defer decisions without creating an account.',
    icon: Inbox,
  },
  {
    title: 'Versioned Project Briefs',
    description: 'Structured A–K briefs with immutable approved versions, change requests, and print-ready export.',
    icon: FileCheck2,
  },
  {
    title: 'Scope Change Control',
    description: 'Classify added, modified, or removed requests with impact estimates before updating any baseline.',
    icon: GitCompareArrows,
  },
  {
    title: 'Multilingual AI (EN / HI / MR)',
    description: 'Analyze client requests and produce structured clarity reports in English, Hindi, or Marathi.',
    icon: Globe2,
  },
  {
    title: 'Email & WhatsApp Ready',
    description: 'Backend-only notification providers with honest status tracking — never simulates fake deliveries.',
    icon: Mail,
  },
  {
    title: 'Advanced Project Estimation',
    description: 'Module-wise hours, duration, indicative cost, manual overrides, assumptions, and CSV export.',
    icon: BarChart3,
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { authStatus, demoLogin } = useApp();
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const isAuthenticated = authStatus === 'authenticated';

  const handleTryDemo = async () => {
    setDemoError('');
    setDemoLoading(true);
    try {
      await demoLogin();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setDemoError(err.message || 'Unable to start the demo workspace right now. Please retry.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div id="home" className="min-h-screen bg-[var(--bg-canvas)] br-text-primary flex flex-col">
      {/* Sticky public navbar */}
      <header className="sticky top-0 z-30 border-b br-border bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#home" className="shrink-0">
            <BrandLogo />
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium br-text-secondary" aria-label="Public navigation">
            <a href="#home" className="hover:text-[var(--text-primary)] transition-colors">Home</a>
            <a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors">How It Works</a>
            <a href="#features" className="hover:text-[var(--text-primary)] transition-colors">Features</a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {isAuthenticated ? (
              <Button size="sm" variant="primary" iconRight={ArrowRight} onClick={() => navigate('/dashboard')}>
                Open Dashboard
              </Button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-1.5 text-[13px] font-medium br-text-secondary hover:text-[var(--text-primary)] transition-colors rounded-lg br-focus"
                >
                  Sign In
                </Link>
                <Button
                  size="sm"
                  variant="primary"
                  iconRight={ArrowRight}
                  disabled={demoLoading}
                  onClick={handleTryDemo}
                >
                  {demoLoading ? 'Starting demo...' : 'Try Live Demo'}
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg br-text-secondary hover:bg-[var(--bg-hover)] cursor-pointer br-focus"
            aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileNavOpen && (
          <div className="md:hidden border-t br-border bg-[var(--bg-surface)] px-4 py-4 space-y-3">
            <nav className="flex flex-col gap-2 text-sm font-medium br-text-secondary">
              <a href="#home" onClick={() => setMobileNavOpen(false)} className="py-1.5">Home</a>
              <a href="#how-it-works" onClick={() => setMobileNavOpen(false)} className="py-1.5">How It Works</a>
              <a href="#features" onClick={() => setMobileNavOpen(false)} className="py-1.5">Features</a>
              {!isAuthenticated && (
                <Link to="/login" onClick={() => setMobileNavOpen(false)} className="py-1.5">Sign In</Link>
              )}
            </nav>
            <Button
              size="md"
              className="w-full"
              iconRight={ArrowRight}
              disabled={demoLoading}
              onClick={() => {
                setMobileNavOpen(false);
                if (isAuthenticated) navigate('/dashboard');
                else handleTryDemo();
              }}
            >
              {isAuthenticated ? 'Open Dashboard' : demoLoading ? 'Starting demo...' : 'Try Live Demo'}
            </Button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Editorial Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="br-label-eyebrow">Requirement Intelligence &amp; Scope Clarity</div>
              <h1 className="br-editorial-heading text-4xl sm:text-5xl lg:text-[52px] leading-[1.06] br-text-primary">
                Turn Vague Client Requests Into Clear, Actionable Projects.
              </h1>
              <p className="text-[15.5px] br-text-secondary leading-relaxed max-w-xl">
                BriefReady transforms unclear client requests into structured requirements, identifies missing decisions, validates project scope, highlights risks and generates approval-ready project briefs.
              </p>

              {demoError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-xs text-[#B42318] flex items-center justify-between gap-3"
                >
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {demoError}
                  </span>
                  <Button size="sm" variant="secondary" onClick={handleTryDemo} disabled={demoLoading}>
                    Retry
                  </Button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Button
                  size="lg"
                  iconRight={ArrowRight}
                  disabled={demoLoading}
                  onClick={isAuthenticated ? () => navigate('/dashboard') : handleTryDemo}
                  className="w-full sm:w-auto"
                >
                  {isAuthenticated
                    ? 'Open Dashboard'
                    : demoLoading
                    ? 'Opening Demo Workspace...'
                    : 'Try Live Demo'}
                </Button>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center rounded-lg border br-border bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-medium br-text-primary hover:bg-[var(--bg-hover)] transition-colors br-focus"
                >
                  Explore How It Works
                </a>
              </div>

              <p className="text-xs br-text-muted">
                No registration required. Explore the working product using our demo workspace.
              </p>
            </div>

            {/* Right: Authentic Product Interface Preview */}
            <div className="lg:col-span-6">
              <div className="br-surface rounded-2xl overflow-hidden shadow-lg border br-border">
                {/* Preview chrome bar */}
                <div className="px-4 py-2.5 border-b br-border bg-[var(--bg-sidebar)] flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E5E7EB]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E5E7EB]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E5E7EB]" />
                    <span className="ml-2 font-medium br-text-secondary">Requirement Intelligence</span>
                  </div>
                  <span className="font-mono text-[10px] br-text-muted">Product preview</span>
                </div>

                {/* Inside two-panel workspace preview */}
                <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x br-border bg-[var(--bg-canvas)]">
                  {/* Left mini panel */}
                  <div className="sm:col-span-5 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-1 text-[10.5px] font-semibold br-text-primary">
                      <span>Original Request</span>
                      <span className="inline-flex items-center gap-1 br-text-muted font-normal">
                        <Lock className="h-2.5 w-2.5" /> Locked
                      </span>
                    </div>
                    <div className="rounded-lg border-l-2 border-l-[var(--brand-primary)] bg-[var(--bg-surface)] px-3 py-2.5 text-[11.5px] br-text-secondary leading-relaxed">
                      &ldquo;Need an online booking portal where patients pick a dentist, get SMS reminders, and reception manages the daily schedule.&rdquo;
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] pt-1">
                      <span className="br-text-muted">Language</span>
                      <span className="font-medium br-text-primary rounded border br-border bg-[var(--bg-surface)] px-2 py-0.5">
                        EN · HI · MR
                      </span>
                    </div>
                  </div>

                  {/* Right mini panel */}
                  <div className="sm:col-span-7 p-4 space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] py-1.5 px-1">
                        <div className="text-[10px] font-medium text-[#067647]">Confirmed</div>
                        <div className="text-sm font-bold text-[#067647] tabular-nums">Source</div>
                      </div>
                      <div className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] py-1.5 px-1">
                        <div className="text-[10px] font-medium text-[#B54708]">Unclear</div>
                        <div className="text-sm font-bold text-[#B54708] tabular-nums">Flagged</div>
                      </div>
                      <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] py-1.5 px-1">
                        <div className="text-[10px] font-medium text-[#B42318]">Missing</div>
                        <div className="text-sm font-bold text-[#B42318] tabular-nums">Ask</div>
                      </div>
                    </div>

                    <div className="rounded-lg border br-border bg-[var(--bg-surface)] p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold br-text-primary">Online appointment booking</span>
                        <span className="text-[9.5px] font-medium px-1.5 py-0.5 rounded-full bg-[#ECFDF3] text-[#067647] border border-[#ABEFC6]">
                          Source verified
                        </span>
                      </div>
                      <div className="flex items-start gap-1.5 text-[10.5px] br-text-muted italic">
                        <Quote className="h-3 w-3 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                        <span>&ldquo;patients pick a dentist&rdquo;</span>
                      </div>
                    </div>

                    <div className="rounded-lg border br-border bg-[var(--bg-surface)] p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold br-text-primary">SMS provider &amp; budget</span>
                        <span className="text-[9.5px] font-medium px-1.5 py-0.5 rounded-full bg-[#FEF3F2] text-[#B42318] border border-[#FECDCA]">
                          Missing decision
                        </span>
                      </div>
                      <p className="text-[10.5px] br-text-muted">Flagged before quoting — never assumed silently.</p>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[10.5px] br-text-muted">
                      <span className="inline-flex items-center gap-1 text-[#067647] font-medium">
                        <CheckCircle2 className="h-3 w-3" /> Evidence-tracked workflow
                      </span>
                      <span>Illustrative example</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works (8-stage real BriefReady workflow) */}
        <section id="how-it-works" className="border-t br-border bg-[var(--bg-sidebar)]/60 py-16 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="br-label-eyebrow">How It Works</div>
              <h2 className="br-editorial-heading text-3xl sm:text-4xl br-text-primary">
                Eight clear stages from first message to verified readiness.
              </h2>
              <p className="text-sm br-text-secondary leading-relaxed">
                Every stage builds on real database records — separating verified client wording from ambiguities, missing decisions, and post-approval changes.
              </p>
            </div>

            <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <StaggerItem key={item.step}>
                    <article className="h-full br-surface rounded-xl p-5 space-y-3 border br-border hover:border-[var(--brand-primary)]/50 transition-colors duration-200 flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-md text-[11px] font-mono font-semibold text-[var(--brand-text)] bg-[var(--brand-soft)] border border-[var(--brand-soft-border)]">
                          {item.step}
                        </span>
                        <div className="h-8 w-8 rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)] flex items-center justify-center">
                          <Icon className="h-4 w-4" strokeWidth={1.85} />
                        </div>
                      </div>
                      <h3 className="text-[14px] font-semibold br-text-primary leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs br-text-secondary leading-relaxed flex-1">
                        {item.description}
                      </p>
                    </article>
                  </StaggerItem>
                );
              })}
            </StaggerGroup>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="border-t br-border py-16 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="br-label-eyebrow">Platform Capabilities</div>
              <h2 className="br-editorial-heading text-3xl sm:text-4xl br-text-primary">
                Eight connected modules built for real client delivery.
              </h2>
              <p className="text-sm br-text-secondary leading-relaxed">
                No fake dashboards or canned AI replies. Every requirement, review decision, brief version, and estimate is stored in MySQL.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <article key={feat.title} className="br-surface rounded-xl p-5 space-y-2.5">
                    <div className="h-9 w-9 rounded-lg bg-[var(--brand-soft)] text-[var(--brand-primary)] flex items-center justify-center">
                      <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
                    </div>
                    <h3 className="text-sm font-semibold br-text-primary">{feat.title}</h3>
                    <p className="text-xs br-text-secondary leading-relaxed">{feat.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="border-t br-border bg-[var(--bg-sidebar)]/60 py-14 sm:py-16">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-5">
            <h2 className="br-editorial-heading text-3xl sm:text-4xl br-text-primary">
              Ready to test BriefReady on a real request?
            </h2>
            <p className="text-sm br-text-secondary">
              Enter the isolated demo workspace immediately — create a project, run live AI analysis, share a review link, and export a brief.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Button
                size="lg"
                iconRight={ArrowRight}
                disabled={demoLoading}
                onClick={isAuthenticated ? () => navigate('/dashboard') : handleTryDemo}
                className="w-full sm:w-auto"
              >
                {isAuthenticated ? 'Open Dashboard' : demoLoading ? 'Opening Demo...' : 'Try Live Demo'}
              </Button>
              {!isAuthenticated && (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-lg border br-border bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-medium br-text-primary hover:bg-[var(--bg-hover)] transition-colors w-full sm:w-auto"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t br-border py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs br-text-muted">
          <BrandLogo />
          <span>From Vague Requests to Verified Project Clarity · React, FastAPI &amp; MySQL</span>
        </div>
      </footer>
    </div>
  );
}
