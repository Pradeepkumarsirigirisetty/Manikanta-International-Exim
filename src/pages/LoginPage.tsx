import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginUser } from '@/api/auth';
import { ApiClientError } from '@/api/client';
import { PortalLayout } from '@/components/auth/PortalLayout';
import { useAuth } from '@/context/AuthContext';
import { LoginPayloadSchema } from '@/schemas/auth';

interface LoginLocationState {
  from?: string;
  prefilledEmail?: string;
  notice?: string;
}

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const state = (location.state as LoginLocationState | null) ?? null;

  const [email, setEmail] = useState(state?.prefilledEmail ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const parsed = LoginPayloadSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Please enter valid login credentials.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);

    try {
      const response = await loginUser(parsed.data);
      setSession(response.token, response.user);
      const target = state?.from && state.from !== '/login' ? state.from : '/dashboard';
      navigate(target, { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        const detail = error.details?.[0];
        setErrorMessage(detail ? `${error.userMessage} (${detail})` : error.userMessage);
      } else {
        setErrorMessage('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout
      kicker="01 / Client Portal"
      title="Sign in to MIE."
      subtitle="Access your protected dashboard, profile settings, and authorized trade records."
      centered
      orbitEmblem
    >
      <section className="portal-card portal-auth-card" data-reveal>
        {state?.notice && (
          <div className="form-success is-visible portal-inline-notice" role="status">
            <span>{state.notice}</span>
          </div>
        )}

        <form className="portal-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
          <div className="field">
            <label htmlFor="login-email">
              Email address <span className="required-mark">*</span>
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">
              Password <span className="required-mark">*</span>
            </label>
            <div className="portal-password-wrap">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="portal-password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <p className="form-error" role="alert">
            {errorMessage}
          </p>

          <div className="portal-form-actions">
            <button className="button" type="submit" disabled={submitting} data-magnetic>
              {submitting ? 'Signing in...' : 'Sign in'}
              <span aria-hidden="true">↗</span>
            </button>
            <Link className="button button-outline" to="/signup" data-magnetic>
              Create account <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </form>

        <p className="portal-footnote">
          Sessions are kept strictly in memory while this tab is open—no tracking cookies or browser storage tokens are
          used.
        </p>
      </section>
    </PortalLayout>
  );
}
