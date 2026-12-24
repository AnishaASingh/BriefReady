import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Button } from '../components/ui/Button';
import { FormField, Input } from '../components/ui/FormInput';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const destination = location.state?.from?.pathname || '/dashboard';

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
            A calm workspace for freelancers to preserve exact client messages, separate facts from assumptions, and move projects forward with confidence.
          </p>

          <div className="pt-4 border-t br-border space-y-3 text-sm br-text-secondary">
            {[
              'Original client messages preserved verbatim and read-only',
              'Source-verified Confirmed, Unclear, Missing & Review classifications',
              'User-isolated workspaces backed by FastAPI & MySQL',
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
        <div className="w-full max-w-[400px] space-y-7 br-enter">
          <div className="lg:hidden">
            <BrandLogo />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight br-text-primary">Sign in</h2>
            <p className="text-sm br-text-muted">
              Continue to your BriefReady workspace.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-xs font-medium text-[#B42318]"
            >
              {error}
            </div>
          )}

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
              size="lg"
              className="w-full mt-2"
              iconRight={ArrowRight}
              disabled={submitting}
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
