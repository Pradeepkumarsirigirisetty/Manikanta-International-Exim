import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { deleteAccount, fetchProfile, updateProfile } from '@/api/auth';
import { ApiClientError } from '@/api/client';
import { PortalLayout } from '@/components/auth/PortalLayout';
import { useAuth } from '@/context/AuthContext';
import { ProfileUpdateFormSchema } from '@/schemas/auth';

export function ProfilePage() {
  const { token, user, isAuthenticated, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      try {
        const res = await fetchProfile(token);
        if (!active) return;
        setName(res.user.name);
        setEmail(res.user.email);
        updateUser(res.user);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          logout();
          navigate('/login', { replace: true, state: { from: '/profile' } });
          return;
        }
        setErrorMessage(
          error instanceof ApiClientError ? error.userMessage : 'Unable to load your profile.',
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [token, updateUser, logout, navigate]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    document.body.classList.toggle('modal-open', confirmDeleteOpen);
    window.dispatchEvent(new CustomEvent('mie-modal-state', { detail: { open: confirmDeleteOpen } }));
    if (!dialog) return;
    if (confirmDeleteOpen && !dialog.open) dialog.showModal();
    if (!confirmDeleteOpen && dialog.open) dialog.close();
    return () => {
      document.body.classList.remove('modal-open');
      window.dispatchEvent(new CustomEvent('mie-modal-state', { detail: { open: false } }));
    };
  }, [confirmDeleteOpen]);

  if (!isAuthenticated || !user || !token) {
    return <Navigate to="/login" replace state={{ from: '/profile' }} />;
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    setErrorMessage('');
    setSuccessMessage('');

    const parsed = ProfileUpdateFormSchema.safeParse({
      name,
      email,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Please review your profile details.');
      return;
    }

    const payload: { name?: string; email?: string; password?: string } = {};
    if (parsed.data.name !== user.name) payload.name = parsed.data.name;
    if (parsed.data.email !== user.email) payload.email = parsed.data.email;
    if (parsed.data.password) payload.password = parsed.data.password;

    if (Object.keys(payload).length === 0) {
      setErrorMessage('Make a change to your name, email, or password before saving.');
      return;
    }

    setSaving(true);
    try {
      const response = await updateProfile(token, payload);
      updateUser(response.user);
      setName(response.user.name);
      setEmail(response.user.email);
      setPassword('');
      setConfirmPassword('');
      setSuccessMessage(response.message ?? 'Profile updated successfully.');
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.status === 401) {
          logout();
          navigate('/login', { replace: true });
          return;
        }
        const detail = error.details?.[0];
        setErrorMessage(detail ? `${error.userMessage} (${detail})` : error.userMessage);
      } else {
        setErrorMessage('Unable to update your profile right now.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    setErrorMessage('');
    try {
      await deleteAccount(token);
      setConfirmDeleteOpen(false);
      logout();
      navigate('/login', {
        replace: true,
        state: { notice: 'Your account has been permanently deleted.' },
      });
    } catch (error) {
      setConfirmDeleteOpen(false);
      setErrorMessage(
        error instanceof ApiClientError ? error.userMessage : 'Unable to delete account right now.',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PortalLayout
      kicker="04 / Account Settings"
      title="Manage your profile."
      subtitle="Update your name, contact email, or password stored in MongoDB."
    >
      <div className="portal-dashboard-grid">
        <section className="portal-card" data-reveal>
          <div className="portal-card-head">
            <div>
              <p className="portal-card-eyebrow">Profile Details</p>
              <h2>Edit Information</h2>
            </div>
            <span className={`portal-role-badge is-${user.role}`}>{user.role.toUpperCase()}</span>
          </div>

          <form className="portal-form" onSubmit={(e) => void handleSave(e)} noValidate>
            <div className="field">
              <label htmlFor="profile-name">
                Full name <span className="required-mark">*</span>
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={100}
                value={name}
                disabled={loading}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="profile-email">
                Email address <span className="required-mark">*</span>
              </label>
              <input
                id="profile-email"
                type="email"
                maxLength={160}
                value={email}
                disabled={loading}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="profile-password">New password (optional)</label>
              <input
                id="profile-password"
                type="password"
                autoComplete="new-password"
                maxLength={128}
                placeholder="Leave blank to keep current password"
                value={password}
                disabled={loading}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="profile-confirm-password">Confirm new password</label>
              <input
                id="profile-confirm-password"
                type="password"
                autoComplete="new-password"
                maxLength={128}
                placeholder="Re-enter new password"
                value={confirmPassword}
                disabled={loading}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <p className="form-error" role="alert">
              {errorMessage}
            </p>

            {successMessage && (
              <div className="form-success is-visible" role="status">
                <span>{successMessage}</span>
              </div>
            )}

            <div className="portal-form-actions">
              <button className="button" type="submit" disabled={saving || loading} data-magnetic>
                {saving ? 'Saving changes...' : 'Save changes'}
                <span aria-hidden="true">↗</span>
              </button>
            </div>
          </form>
        </section>

        <section className="portal-card portal-danger-card" data-reveal>
          <p className="portal-card-eyebrow">Account Deletion</p>
          <h2>Delete account</h2>
          <p className="portal-muted">
            Permanently removes your user document from MongoDB and logs the deletion event in SQLite. Your current
            session token will immediately become invalid.
          </p>
          <div className="portal-form-actions">
            <button
              type="button"
              className="button portal-danger-button"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              Delete my account <span aria-hidden="true">↗</span>
            </button>
          </div>
        </section>
      </div>

      <dialog
        ref={deleteDialogRef}
        className="product-dialog portal-dialog"
        aria-labelledby="delete-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          setConfirmDeleteOpen(false);
        }}
        onClick={(e) => {
          if (e.target === deleteDialogRef.current) setConfirmDeleteOpen(false);
        }}
      >
        <div className="modal-panel portal-dialog-panel">
          <button
            className="modal-close"
            type="button"
            aria-label="Close confirmation dialog"
            onClick={() => setConfirmDeleteOpen(false)}
          >
            ×
          </button>
          <p className="section-kicker">Permanent Action</p>
          <h3 id="delete-dialog-title">Confirm account deletion?</h3>
          <p className="portal-muted">
            This will permanently delete <strong>{user.email}</strong>. This action cannot be undone.
          </p>
          <div className="portal-form-actions">
            <button
              type="button"
              className="button portal-danger-button"
              disabled={deleting}
              onClick={() => void handleDeleteAccount()}
            >
              {deleting ? 'Deleting...' : 'Yes, delete permanently'}
            </button>
            <button
              type="button"
              className="button button-outline"
              onClick={() => setConfirmDeleteOpen(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      </dialog>
    </PortalLayout>
  );
}
