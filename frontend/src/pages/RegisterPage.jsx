import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Button } from '../components/ui/Button';
import { FormField, Input } from '../components/ui/FormInput';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useApp();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!email.trim()) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] grid grid-cols-1 lg:grid-cols-12">
      <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-14 border-r br-border bg-[var(--bg-sidebar)]">
        <BrandLogo />

        <div className="max-w-lg space-y-6">
          <div className="br-label-eyebrow">Create Your Workspace</div>
          <h1 className="br-editorial-heading text-[52px] leading-[1.06] br-text-primary">
            Start every client engagement with <span className="italic text-[var(--brand-primary)]">honest</span> clarity.
          </h1>
          <p className="text-[15px] br-text-secondary leading-relaxed">
            Organize client requests, preserve exact source wording, and prepare clear requirements before writing a single line of code.
          </p>

          <div className="pt-4 border-t br-border space-y-3 text-sm br-text-secondary">
            {[
              'Dedicated private workspace for your projects',
              'Structured requirement analysis with source-phrase checks',
              'No invented pricing, deadlines, or fake statistics',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5">
                <Check className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" strokeWidth={2.2} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs br-text-muted">
          BriefReady · From Vague Requests to Verified Project Clarity
        </div>
      </div>

      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[400px] space-y-7 br-enter">
          <div className="lg:hidden">
            <BrandLogo />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight br-text-primary">Create account</h2>
            <p className="text-sm br-text-muted">
              Set up your freelancer workspace in seconds.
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
            <FormField label="Full name" required>
              <Input
                placeholder="e.g., Ankit Sharma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </FormField>
            <FormField label="Email address" required>
              <Input
                type="email"
                autoComplete="email"
                placeholder="you@studio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>
            <FormField label="Password" required hint="Minimum 8 characters.">
              <Input
                type="password"
                autoComplete="new-password"
                placeholder="Create a strong password"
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
              {submitting ? 'Creating account...' : 'Create account'}
            </Button>
          </form>

          <p className="text-sm br-text-muted text-center">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[var(--brand-primary)] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
