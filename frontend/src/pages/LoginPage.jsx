import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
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
  const [demoEnabled, setDemoEnabled] = useState(false);
  const [error, setError] = useState('');

  const destination = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    let active = true;
    authService
      .getDemoInfo()
      .then((info) => {
        if (active && info?.enabled) setDemoEnabled(true);
      })
      .catch(() => {
        if (active) setDemoEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || demoLoading) return;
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
    if (submitting || demoLoading) return;
    setError('');
    setDemoLoading(true);
    try {
      await demoLogin();
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to start the demo workspace right now. Please try again.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] grid grid-cols-1 lg:grid-cols-12">
      {/* Editorial left column */}
      <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-12 xl:p-14 border-r br-border bg-[var(--bg-sidebar)]">
        <Link to="/" className="w-fit rounded-lg br-focus">
          <BrandLogo />
        </Link>

        <div className="max-w-lg space-y-6">
          <div className="br-label-eyebrow">Requirement Intelligence Platform</div>
          <h1 className="br-editorial-heading text-4xl xl:text-[46px] leading-[1.08] br-text-primary">
            From vague requests to <span className="italic text-[var(--brand-primary)]">verified</span> project clarity.
          </h1>
          <p className="text-[15px] br-text-secondary leading-relaxed">
            Preserve original client messages verbatim, validate scope boundaries, collaborate via secure links, and track readiness in one calm workspace.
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

      {/* Right sign-in column */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[400px] space-y-6 br-enter">
          <div className="lg:hidden flex justify-center">
            <Link to="/" className="rounded-lg br-focus">
              <BrandLogo />
            </Link>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight br-text-primary">
              Welcome back to BriefReady
            </h2>
            <p className="text-sm br-text-muted leading-relaxed">
              Sign in to manage your projects and turn requirements into clarity.
            </p>
          </div>

          <div className="br-surface rounded-2xl p-6 space-y-5 shadow-xs">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-xs font-medium text-[#B42318] leading-relaxed"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <FormField label="Email address" required>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="you@studio.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting || demoLoading}
                />
              </FormField>
              <FormField label="Password" required>
                <Input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting || demoLoading}
                />
              </FormField>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                iconRight={ArrowRight}
                disabled={submitting || demoLoading}
              >
                {submitting ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>

            {demoEnabled && (
              <>
                <div className="relative flex items-center">
                  <div className="flex-grow border-t br-border" />
                  <span className="shrink mx-3 text-[11px] br-text-muted">or</span>
                  <div className="flex-grow border-t br-border" />
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  className="w-full"
                  icon={Sparkles}
                  disabled={demoLoading || submitting}
                  onClick={handleTryDemo}
                >
                  {demoLoading ? 'Starting live demo...' : 'Try Live Demo'}
                </Button>
              </>
            )}
          </div>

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
