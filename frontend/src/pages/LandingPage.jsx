import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BrainCircuit,
  ShieldCheck,
  Compass,
  Inbox,
  FileCheck2,
  FileText,
  GitCompareArrows,
  BarChart3,
  Calculator,
  Globe2,
  Mail,
  MessageCircle,
  Lock,
  Quote,
  CheckCircle2,
  AlertTriangle,
  Menu,
  X,
  FolderKanban,
  Shield,
  Clock,
  FileSpreadsheet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Button } from '../components/ui/Button';
import { EASE_PREMIUM, StaggerGroup, StaggerItem } from '../components/ui/MotionPrimitives';

const VALUE_PILLARS = [
  {
    title: 'Preserve exact client wording',
    description: 'Every request is locked read-only on intake so extracted requirements trace back to verbatim evidence.',
    icon: Lock,
  },
  {
    title: 'Expose gaps before you quote',
    description: 'Ambiguities, missing decisions, and unverified assumptions are surfaced separately — never silently assumed.',
    icon: AlertTriangle,
  },
  {
    title: 'Keep approvals auditable',
    description: 'Clients review and approve specific brief versions through secure links while change requests protect your baseline.',
    icon: ShieldCheck,
  },
];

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

const PLATFORM_FEATURES = [
  {
    title: 'Project Workspace',
    description: 'Create, organise, and manage client requests with permanent source preservation and full ownership isolation.',
    icon: FolderKanban,
  },
  {
    title: 'Requirement Intelligence',
    description: 'Structured classification into confirmed, unclear, missing, and review-needed items with version history.',
    icon: BrainCircuit,
  },
  {
    title: 'Scope Analysis',
    description: 'Audit evidence phrases and separate confirmed scope, working assumptions, and explicit exclusions.',
    icon: ShieldCheck,
  },
  {
    title: 'Project Risk Analysis',
    description: 'Screen blueprints, user journeys, and risks prioritised by impact, uncertainty, and dependency.',
    icon: Compass,
  },
  {
    title: 'Client Review Portal',
    description: 'Expiring, revocable public links where clients accept, adjust, or defer decisions without signing up.',
    icon: Inbox,
  },
  {
    title: 'Versioned Briefs & Changes',
    description: 'Immutable approved briefs, baseline comparisons, change request approvals, and print-ready exports.',
    icon: FileCheck2,
  },
];

const KEY_INNOVATIONS = [
  {
    eyebrow: 'Multilingual AI',
    title: 'English, Hindi & Marathi Analysis',
    description: 'Analyze client requests and review structured clarity output in English, हिन्दी, or मराठी while preserving the original source wording verbatim.',
    points: ['Unicode-safe verbatim evidence checks', 'Language-tagged analysis version history', 'Live Groq AI with honest error & retry handling'],
    icon: Globe2,
    tag: 'Live AI Powered',
  },
  {
    eyebrow: 'Client Notifications',
    title: 'Email & WhatsApp Integration',
    description: 'Share review links, clarification requests, brief approvals, and scope updates directly through backend-only SMTP/Resend and Meta/Twilio providers.',
    points: ['Zero API keys exposed to the browser', 'Delivery status logged honestly in MySQL', 'Clear "Not Configured" state when credentials are absent'],
    icon: Mail,
    extraIcon: MessageCircle,
    tag: 'Provider-Ready',
  },
  {
    eyebrow: 'Transparent Planning',
    title: 'Advanced Project Estimation',
    description: 'Generate indicative effort, duration, and cost ranges straight from real saved requirements and custom scope items — never hardcoded quotes.',
    points: ['Low / Expected / High ranges with contingency', 'Manual adjustment overrides & saved version history', 'One-click CSV export & missing-scope warnings'],
    icon: Calculator,
    extraIcon: FileSpreadsheet,
    tag: 'Indicative Estimates',
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { authStatus, demoLogin } = useApp();
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const isAuthenticated = authStatus === 'authenticated';

  const handleGetStarted = async () => {
    if (isAuthenticated) {
      navigate('/dashboard');
      return;
    }
    setDemoError('');
    setDemoLoading(true);
    try {
      await demoLogin();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setDemoError(err.message || 'Unable to open the demo workspace right now. Please retry.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div id="home" className="min-h-screen bg-[var(--bg-canvas)] br-text-primary flex flex-col overflow-x-hidden">
      {/* Sticky Navigation */}
      <header className="sticky top-0 z-30 border-b br-border bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 h-16 flex items-center justify-between gap-4">
          <a href="#home" className="shrink-0 rounded-lg br-focus">
            <BrandLogo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium br-text-secondary" aria-label="Public navigation">
            <a href="#features" className="hover:text-[var(--text-primary)] transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors">How It Works</a>
            <a href="#innovations" className="hover:text-[var(--text-primary)] transition-colors">Innovations</a>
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
                  className="px-3.5 py-2 text-[13px] font-medium br-text-secondary hover:text-[var(--text-primary)] transition-colors rounded-lg br-focus"
                >
                  Sign In
                </Link>
                <Button
                  size="sm"
                  variant="primary"
                  iconRight={ArrowRight}
                  disabled={demoLoading}
                  onClick={handleGetStarted}
                >
                  {demoLoading ? 'Starting demo...' : 'Get Started'}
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

        {mobileNavOpen && (
          <div className="md:hidden border-t br-border bg-[var(--bg-surface)] px-5 py-4 space-y-3">
            <nav className="flex flex-col gap-2 text-sm font-medium br-text-secondary">
              <a href="#features" onClick={() => setMobileNavOpen(false)} className="py-1.5">Features</a>
              <a href="#how-it-works" onClick={() => setMobileNavOpen(false)} className="py-1.5">How It Works</a>
              <a href="#innovations" onClick={() => setMobileNavOpen(false)} className="py-1.5">Innovations</a>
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
                handleGetStarted();
              }}
            >
              {isAuthenticated ? 'Open Dashboard' : demoLoading ? 'Starting demo...' : 'Get Started'}
            </Button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section — full balanced desktop first screen */}
        <section className="relative border-b br-border bg-[var(--bg-canvas)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.42]"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 65% 55% at 75% 20%, var(--brand-soft), transparent 70%)',
            }}
          />
          <div className="relative max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-18 lg:py-20 min-h-[calc(100vh-4rem)] lg:min-h-[680px] flex flex-col justify-center">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE_PREMIUM }}
                className="lg:col-span-5 space-y-6"
              >
                <div className="inline-flex items-center gap-2 rounded-full border br-border bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-medium br-text-secondary shadow-2xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-primary)]" />
                  Requirement Intelligence for Freelancers &amp; Teams
                </div>

                <h1 className="br-editorial-heading text-4xl sm:text-5xl lg:text-[52px] leading-[1.06] br-text-primary">
                  Turn Vague Client Requests Into Clear, Actionable Projects.
                </h1>

                <p className="text-[15.5px] br-text-secondary leading-relaxed">
                  BriefReady transforms unclear client messages into structured requirements, surfaces missing decisions, validates scope boundaries, highlights risks, and generates approval-ready project briefs.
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
                    <Button size="sm" variant="secondary" onClick={handleGetStarted} disabled={demoLoading}>
                      Retry
                    </Button>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Button
                    size="lg"
                    iconRight={ArrowRight}
                    disabled={demoLoading}
                    onClick={handleGetStarted}
                    className="w-full sm:w-auto"
                  >
                    {isAuthenticated
                      ? 'Open Dashboard'
                      : demoLoading
                      ? 'Opening Demo...'
                      : 'Get Started'}
                  </Button>
                  <a
                    href="#how-it-works"
                    className="inline-flex items-center justify-center rounded-lg border br-border bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-medium br-text-primary hover:bg-[var(--bg-hover)] transition-colors br-focus"
                  >
                    Explore How It Works
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs br-text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                    No registration required for live demo
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Globe2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                    English · Hindi · Marathi
                  </span>
                </div>
              </motion.div>

              {/* Right: Spacious Editorial Workspace Preview */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.08, ease: EASE_PREMIUM }}
                className="lg:col-span-7"
              >
                <div className="br-surface rounded-2xl overflow-hidden shadow-xl border br-border">
                  {/* Window chrome */}
                  <div className="px-4 py-3 border-b br-border bg-[var(--bg-sidebar)] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D1D5DB]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D1D5DB]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D1D5DB]" />
                      </span>
                      <span className="text-xs font-semibold br-text-primary truncate ml-1.5">
                        BriefReady Workspace · Requirement Intelligence
                      </span>
                    </div>
                    <span className="text-[10.5px] font-mono br-text-muted shrink-0 rounded-full border br-border bg-[var(--bg-surface)] px-2.5 py-0.5">
                      Illustrative preview
                    </span>
                  </div>

                  {/* Two-panel realistic UI */}
                  <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x br-border bg-[var(--bg-canvas)]">
                    {/* Left panel: Request & controls */}
                    <div className="md:col-span-5 p-5 space-y-4 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold br-text-primary">
                          <span>Original Client Request</span>
                          <span className="inline-flex items-center gap-1 br-text-muted font-normal">
                            <Lock className="h-3 w-3" /> Read-only
                          </span>
                        </div>
                        <div className="rounded-xl border-l-[3px] border-l-[var(--brand-primary)] bg-[var(--bg-surface)] border br-border px-3.5 py-3 text-xs br-text-secondary leading-[1.65]">
                          &ldquo;We need an online booking web app where patients choose a dentist, book cleaning or root canal slots, and receive SMS reminders. Receptionists need a daily calendar. Budget isn&rsquo;t finalized yet.&rdquo;
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="rounded-lg border br-border bg-[var(--bg-surface)] px-3 py-2">
                            <div className="br-text-muted">Language</div>
                            <div className="font-semibold br-text-primary mt-0.5">EN · HI · MR</div>
                          </div>
                          <div className="rounded-lg border br-border bg-[var(--bg-surface)] px-3 py-2">
                            <div className="br-text-muted">Budget</div>
                            <div className="font-semibold text-[#B42318] mt-0.5">Not specified</div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t br-border flex items-center justify-between text-[11px] br-text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3 w-3" /> Verbatim source preserved
                        </span>
                        <span className="font-mono">v1</span>
                      </div>
                    </div>

                    {/* Right panel: Structured classifications */}
                    <div className="md:col-span-7 p-5 space-y-3.5">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] py-2 px-2">
                          <div className="text-[10.5px] font-semibold text-[#067647]">Confirmed</div>
                          <div className="text-[10px] text-[#067647]/80 mt-0.5">Source verified</div>
                        </div>
                        <div className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] py-2 px-2">
                          <div className="text-[10.5px] font-semibold text-[#B54708]">Unclear</div>
                          <div className="text-[10px] text-[#B54708]/80 mt-0.5">Needs detail</div>
                        </div>
                        <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] py-2 px-2">
                          <div className="text-[10.5px] font-semibold text-[#B42318]">Missing</div>
                          <div className="text-[10px] text-[#B42318]/80 mt-0.5">Ask client</div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="rounded-xl border br-border bg-[var(--bg-surface)] p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold br-text-primary">Online appointment booking</span>
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#ECFDF3] text-[#067647] border border-[#ABEFC6]">
                              Confirmed
                            </span>
                          </div>
                          <div className="flex items-start gap-1.5 text-[11px] br-text-muted italic bg-[var(--bg-subtle)]/65 rounded-md px-2.5 py-1.5">
                            <Quote className="h-3 w-3 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                            <span>&ldquo;book cleaning or root canal slots&rdquo;</span>
                          </div>
                        </div>

                        <div className="rounded-xl border br-border bg-[var(--bg-surface)] p-3.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold br-text-primary">SMS provider &amp; reminder timing</span>
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#FFFAEB] text-[#B54708] border border-[#FEDF89]">
                              Unclear
                            </span>
                          </div>
                          <p className="text-[11px] br-text-muted">
                            Flagged for client clarification before estimating integration cost.
                          </p>
                        </div>

                        <div className="rounded-xl border br-border bg-[var(--bg-surface)] p-3.5 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold br-text-primary">Target launch date &amp; budget</div>
                            <div className="text-[11px] br-text-muted mt-0.5">Never assumed silently in scope</div>
                          </div>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#FEF3F2] text-[#B42318] border border-[#FECDCA] shrink-0">
                            Missing
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t br-border flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 text-[#067647] font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Evidence-mapped &amp; reviewable
                        </span>
                        <span className="br-text-muted">Ready for brief &amp; estimation</span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Value Proposition Strip */}
        <section className="border-b br-border bg-[var(--bg-sidebar)]/55">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-12 sm:py-14">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
              {VALUE_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div key={pillar.title} className="flex items-start gap-4">
                    <div className="h-10 w-10 rounded-xl bg-[var(--bg-surface)] border br-border text-[var(--brand-primary)] flex items-center justify-center shrink-0 shadow-2xs">
                      <Icon className="h-4.5 w-4.5" strokeWidth={1.85} />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-sm font-semibold br-text-primary">{pillar.title}</h2>
                      <p className="text-xs br-text-secondary leading-relaxed">{pillar.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Key Features Grid */}
        <section id="features" className="py-16 sm:py-22 bg-[var(--bg-canvas)]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <div className="br-label-eyebrow">Platform Capabilities</div>
              <h2 className="br-editorial-heading text-3xl sm:text-4xl br-text-primary">
                Everything needed to move from raw email to approved scope.
              </h2>
              <p className="text-sm br-text-secondary leading-relaxed">
                Every requirement, client response, brief version, and risk record is stored in MySQL with strict project ownership.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {PLATFORM_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <article
                    key={feat.title}
                    className="br-surface rounded-2xl p-6 border br-border hover:border-[var(--brand-primary)]/45 transition-colors duration-200 flex flex-col gap-3"
                  >
                    <div className="h-10 w-10 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)] flex items-center justify-center">
                      <Icon className="h-4.5 w-4.5" strokeWidth={1.85} />
                    </div>
                    <h3 className="text-[15px] font-semibold br-text-primary">{feat.title}</h3>
                    <p className="text-xs br-text-secondary leading-relaxed flex-1">{feat.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works — 8-stage workflow */}
        <section id="how-it-works" className="border-t br-border bg-[var(--bg-sidebar)]/55 py-16 sm:py-22">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <div className="br-label-eyebrow">How It Works</div>
              <h2 className="br-editorial-heading text-3xl sm:text-4xl br-text-primary">
                Eight clear stages from first message to verified readiness.
              </h2>
              <p className="text-sm br-text-secondary leading-relaxed">
                A transparent, repeatable sequence designed for freelancers, small agencies, and non-technical clients.
              </p>
            </div>

            <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <StaggerItem key={item.step}>
                    <article className="h-full br-surface rounded-2xl p-5 border br-border hover:border-[var(--brand-primary)]/45 transition-colors duration-200 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-md text-[11px] font-mono font-semibold text-[var(--brand-text)] bg-[var(--brand-soft)] border border-[var(--brand-soft-border)]">
                          {item.step}
                        </span>
                        <div className="h-8 w-8 rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)] flex items-center justify-center">
                          <Icon className="h-4 w-4" strokeWidth={1.85} />
                        </div>
                      </div>
                      <h3 className="text-[14px] font-semibold br-text-primary leading-snug">{item.title}</h3>
                      <p className="text-xs br-text-secondary leading-relaxed flex-1">{item.description}</p>
                    </article>
                  </StaggerItem>
                );
              })}
            </StaggerGroup>
          </div>
        </section>

        {/* Three Key Innovations */}
        <section id="innovations" className="border-t br-border py-16 sm:py-22 bg-[var(--bg-canvas)]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <div className="br-label-eyebrow">Key Innovations</div>
              <h2 className="br-editorial-heading text-3xl sm:text-4xl br-text-primary">
                Built for multilingual teams, real delivery, and honest estimates.
              </h2>
              <p className="text-sm br-text-secondary leading-relaxed">
                Three practical extensions layered directly on top of BriefReady&rsquo;s MySQL-backed workflow.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {KEY_INNOVATIONS.map((inn) => {
                const Icon = inn.icon;
                const ExtraIcon = inn.extraIcon;
                return (
                  <article
                    key={inn.title}
                    className="br-surface rounded-2xl p-6 border br-border flex flex-col gap-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="h-9 w-9 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)] flex items-center justify-center">
                          <Icon className="h-4.5 w-4.5" strokeWidth={1.85} />
                        </div>
                        {ExtraIcon && (
                          <div className="h-9 w-9 rounded-xl bg-[var(--bg-subtle)] br-text-secondary flex items-center justify-center">
                            <ExtraIcon className="h-4 w-4" strokeWidth={1.75} />
                          </div>
                        )}
                      </div>
                      <span className="text-[10.5px] font-medium px-2.5 py-0.5 rounded-full border br-border bg-[var(--bg-subtle)] br-text-secondary">
                        {inn.tag}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="br-label-eyebrow">{inn.eyebrow}</div>
                      <h3 className="text-base font-semibold br-text-primary">{inn.title}</h3>
                      <p className="text-xs br-text-secondary leading-relaxed">{inn.description}</p>
                    </div>

                    <ul className="mt-auto pt-3 border-t br-border space-y-2 text-xs br-text-secondary">
                      {inn.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="border-t br-border bg-[var(--bg-sidebar)]/65 py-16 sm:py-20">
          <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center space-y-5">
            <div className="br-label-eyebrow">Live Workspace</div>
            <h2 className="br-editorial-heading text-3xl sm:text-4xl br-text-primary">
              Ready to bring verified clarity to your next project?
            </h2>
            <p className="text-sm br-text-secondary leading-relaxed max-w-xl mx-auto">
              Open the isolated demo workspace right away — create a project, run live multilingual AI analysis, share a client review link, and export an estimate.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button
                size="lg"
                iconRight={ArrowRight}
                disabled={demoLoading}
                onClick={handleGetStarted}
                className="w-full sm:w-auto"
              >
                {isAuthenticated ? 'Open Dashboard' : demoLoading ? 'Opening Demo...' : 'Get Started'}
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

      {/* Structured Footer */}
      <footer className="border-t br-border bg-[var(--bg-surface)] py-10 px-5 sm:px-8 lg:px-10">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 space-y-3">
            <BrandLogo />
            <p className="text-xs br-text-muted leading-relaxed max-w-xs">
              From vague client requests to verified project clarity. Built with React, FastAPI, SQLAlchemy, and MySQL.
            </p>
          </div>
          <div className="md:col-span-3 space-y-2.5 text-xs">
            <div className="font-semibold br-text-primary">Product</div>
            <ul className="space-y-1.5 br-text-muted">
              <li><a href="#features" className="hover:text-[var(--text-primary)] transition-colors">Features</a></li>
              <li><a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors">How It Works</a></li>
              <li><a href="#innovations" className="hover:text-[var(--text-primary)] transition-colors">Innovations</a></li>
            </ul>
          </div>
          <div className="md:col-span-4 space-y-2.5 text-xs">
            <div className="font-semibold br-text-primary">Access</div>
            <ul className="space-y-1.5 br-text-muted">
              <li><Link to="/login" className="hover:text-[var(--text-primary)] transition-colors">Sign In</Link></li>
              <li><Link to="/register" className="hover:text-[var(--text-primary)] transition-colors">Create Account</Link></li>
              <li>
                <button
                  type="button"
                  onClick={handleGetStarted}
                  className="hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  Open Live Demo
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-8 pt-5 border-t br-border flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] br-text-muted">
          <span>BriefReady · Requirement Intelligence &amp; Scope Clarity</span>
          <span>Live data persisted securely in MySQL</span>
        </div>
      </footer>
    </div>
  );
}
