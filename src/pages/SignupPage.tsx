import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signupUser } from '@/api/auth';
import { ApiClientError } from '@/api/client';
import { PortalLayout } from '@/components/auth/PortalLayout';
import { SignupPayloadSchema } from '@/schemas/auth';

export function SignupPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [createdEmail, setCreatedEmail] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const parsed = SignupPayloadSchema.safeParse({
      name,
      email,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Please review the highlighted fields.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);

    try {
      const result = await signupUser({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      setCreatedEmail(result.user.email);
    } catch (error) {
      if (error instanceof ApiClientError) {
        const detail = error.details?.[0];
        setErrorMessage(detail ? `${error.userMessage} (${detail})` : error.userMessage);
      } else {
        setErrorMessage('Unable to register right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout
      kicker="02 / Account Registration"
      title="Create an account."
      subtitle="Register a Manikanta International Exim portal account with encrypted password protection."
      centered
      orbitEmblem
    >
      <section className="portal-card portal-auth-card" data-reveal>
        {createdEmail ? (
          <div className="portal-created-state">
            <div className="form-success is-visible" role="status">
              <span>
                Account created for <strong>{createdEmail}</strong> with standard user access.
              </span>
            </div>
            <div className="portal-form-actions">
              <button
                type="button"
                className="button"
                data-magnetic
                onClick={() =>
                  navigate('/login', {
                    state: {
                      prefilledEmail: createdEmail,
                      notice: 'Registration complete. Sign in with your new credentials.',
                    },
                  })
                }
              >
                Continue to sign in <span aria-hidden="true">↗</span>
              </button>
              <Link className="button button-outline" to="/">
                Back to home
              </Link>
            </div>
          </div>
        ) : (
          <form className="portal-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
            <div className="field">
              <label htmlFor="signup-name">
                Full name <span className="required-mark">*</span>
              </label>
              <input
                id="signup-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={100}
                placeholder="Ravi Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="signup-email">
                Email address <span className="required-mark">*</span>
              </label>
              <input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={160}
                placeholder="buyer@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="signup-password">
                Password <span className="required-mark">*</span>
              </label>
              <div className="portal-password-wrap">
                <input
                  id="signup-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  maxLength={128}
                  placeholder="Minimum 6 characters"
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

            <div className="field">
              <label htmlFor="signup-confirm">
                Confirm password <span className="required-mark">*</span>
              </label>
              <input
                id="signup-confirm"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={128}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <p className="form-error" role="alert">
              {errorMessage}
            </p>

            <div className="portal-form-actions">
              <button className="button" type="submit" disabled={submitting} data-magnetic>
                {submitting ? 'Creating account...' : 'Create account'}
                <span aria-hidden="true">↗</span>
              </button>
              <Link className="button button-outline" to="/login">
                Already registered? Sign in
              </Link>
            </div>
          </form>
        )}
      </section>
    </PortalLayout>
  );
}
