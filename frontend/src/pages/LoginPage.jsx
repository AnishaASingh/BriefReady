import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, Check, Sparkles, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { authService } from '../api/services';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Button } from '../components/ui/Button';
import { FormField, Input } from '../components/ui/FormInput';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, demoLogin } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoInfo, setDemoInfo] = useState(null);
  const [error, setError] = useState('');

  const destination = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    let active = true;
    authService
      .getDemoInfo()
      .then((info) => {
        if (active && info?.enabled) setDemoInfo(info);
      })
      .catch(() => {
        // Non-fatal; standard sign-in remains usable
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTryDemo = async () => {
    setError('');
    if (demoInfo?.email && demoInfo?.password) {
      setEmail(demoInfo.email);
      setPassword(demoInfo.password);
    }
    setDemoLoading(true);
    try {
      await demoLogin();
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in to the demo workspace right now.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] grid grid-cols-1 lg:grid-cols-12">
      {/* Editorial left column */}
      <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-14 border-r br-border bg-[var(--bg-sidebar)]">
        <BrandLogo />

        <div className="max-w-lg space-y-6">
          <div className="br-label-eyebrow">Requirement Intelligence Platform</div>
          <h1 className="br-editorial-heading text-[52px] leading-[1.06] br-text-primary">
            From vague requests to <span className="italic text-[var(--brand-primary)]">verified</span> project clarity.
          </h1>
          <p className="text-[15px] br-text-secondary leading-relaxed">
            A calm workspace for freelancers to preserve exact client messages, validate scope boundaries, collaborate via secure links, and estimate effort honestly.
          </p>

          <div className="pt-4 border-t br-border space-y-3 text-sm br-text-secondary">
            {[
              'Original client messages preserved verbatim and read-only',
              'Multilingual AI analysis (English, Hindi & Marathi) with evidence checks',
              'Client review links, versioned briefs, scope changes & estimation',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" strokeWidth={2.2} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs br-text-muted">
          BriefReady · Built for freelancers and small development teams
        </div>
      </div>

      {/* Right form column */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px] space-y-6 br-enter">
          <div className="lg:hidden">
            <BrandLogo />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight br-text-primary">Sign in</h2>
            <p className="text-sm br-text-muted">
              Continue to your BriefReady workspace or explore instantly with the demo account.
            </p>
          </div>

          {/* Dedicated Judge / Evaluator Demo Access Card */}
          {demoInfo?.enabled && (
            <div className="rounded-xl border border-[var(--brand-soft-border)] bg-[var(--brand-soft)]/55 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-[var(--brand-text)] inline-flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5" /> Demo Account (Instant Access)
                  </div>
                  <p className="text-[11px] br-text-secondary leading-snug">
                    No OTP or registration required. Isolated workspace with a sample project ready to explore.
                  </p>
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-surface)] border br-border px-3 py-2 text-[11px] font-mono space-y-0.5">
                <div><span className="br-text-muted">Email:</span> <strong className="br-text-primary">{demoInfo.email}</strong></div>
                <div><span className="br-text-muted">Password:</span> <strong className="br-text-primary">{demoInfo.password}</strong></div>
              </div>
              <Button
                type="button"
                variant="primary"
                size="md"
                className="w-full"
                icon={Sparkles}
                disabled={demoLoading || submitting}
                onClick={handleTryDemo}
              >
                {demoLoading ? 'Signing in to demo...' : 'Try Demo Account'}
              </Button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-xs font-medium text-[#B42318]"
            >
              {error}
            </div>
          )}

          <div className="relative flex items-center">
            <div className="flex-grow border-t br-border" />
            <span className="shrink mx-3 text-[11px] br-text-muted">or sign in with email</span>
            <div className="flex-grow border-t br-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Email address" required>
              <Input
                type="email"
                autoComplete="email"
                placeholder="you@studio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>
            <FormField label="Password" required>
              <Input
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FormField>
            <Button
              type="submit"
              variant="secondary"
              size="lg"
              className="w-full mt-2"
              iconRight={ArrowRight}
              disabled={submitting || demoLoading}
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <p className="text-sm br-text-muted text-center">
            New to BriefReady?{' '}
            <Link to="/register" className="font-semibold text-[var(--brand-primary)] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
