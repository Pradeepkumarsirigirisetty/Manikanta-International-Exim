import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { fetchDashboard } from '@/api/auth';
import { ApiClientError } from '@/api/client';
import { PortalLayout } from '@/components/auth/PortalLayout';
import { useAuth } from '@/context/AuthContext';
import type { DashboardResponse } from '@/schemas/auth';

function formatTimestamp(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DashboardPage() {
  const { token, user, isAuthenticated, isAdmin, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const triggerReload = () => {
    setLoading(true);
    setErrorMessage('');
    setReloadTick((t) => t + 1);
  };

  useEffect(() => {
    if (!isAuthenticated || !token) return;
    let active = true;

    fetchDashboard(token)
      .then((response) => {
        if (!active) return;
        setData(response);
        setErrorMessage('');
        updateUser(response.user);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          logout();
          navigate('/login', {
            replace: true,
            state: { from: '/dashboard', notice: 'Your session expired. Please sign in again.' },
          });
          return;
        }
        setErrorMessage(
          error instanceof ApiClientError ? error.userMessage : 'Unable to load dashboard right now.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, token, reloadTick, updateUser, logout, navigate]);

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: '/dashboard' }} />;
  }

  const activeUser = data?.user ?? user;

  return (
    <PortalLayout
      kicker="03 / Protected Dashboard"
      title={`Welcome, ${activeUser.name}.`}
      subtitle={data?.message ?? 'Authenticated Manikanta International Exim account workspace.'}
    >
      {errorMessage && (
        <div className="portal-notice is-error" role="alert">
          <span>{errorMessage}</span>
          <button type="button" className="button button-small" onClick={triggerReload}>
            Retry
          </button>
        </div>
      )}

      <div className="portal-dashboard-grid">
        <section className="portal-card portal-forest-card" data-reveal>
          <div className="portal-card-head">
            <div>
              <p className="portal-card-eyebrow">Authenticated Profile</p>
              <h2>{activeUser.name}</h2>
            </div>
            <span className={`portal-role-badge is-${activeUser.role}`}>
              {activeUser.role.toUpperCase()}
            </span>
          </div>

          <dl className="portal-meta-list">
            <div>
              <dt>Email</dt>
              <dd>{activeUser.email}</dd>
            </div>
            <div>
              <dt>Account ID</dt>
              <dd className="portal-mono">{activeUser.id}</dd>
            </div>
            <div>
              <dt>Registered</dt>
              <dd>{formatTimestamp(activeUser.createdAt)}</dd>
            </div>
            <div>
              <dt>Last Updated</dt>
              <dd>{formatTimestamp(activeUser.updatedAt)}</dd>
            </div>
          </dl>

          <div className="portal-form-actions">
            <Link className="button button-small" to="/profile" data-magnetic>
              Manage profile <span aria-hidden="true">↗</span>
            </Link>
            {isAdmin && (
              <Link className="button button-outline button-small" to="/admin" data-magnetic>
                Open Admin Console <span aria-hidden="true">↗</span>
              </Link>
            )}
            <button
              type="button"
              className="button button-outline button-small"
              onClick={triggerReload}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </section>

        <section className="portal-card" data-reveal>
          <div className="portal-card-head">
            <div>
              <p className="portal-card-eyebrow">SQLite Activity Summary</p>
              <h2>Event Breakdown</h2>
            </div>
          </div>

          {loading && !data ? (
            <p className="portal-muted">Loading your recent activity...</p>
          ) : data && data.activitySummary.length > 0 ? (
            <div className="portal-stat-grid">
              {data.activitySummary.map((item) => (
                <div className="portal-stat-tile" key={item.category}>
                  <span className="portal-stat-value">{item.count}</span>
                  <span className="portal-stat-label">{item.category}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="portal-muted">No recorded activity summary yet.</p>
          )}
        </section>
      </div>

      <section className="portal-card" data-reveal>
        <div className="portal-card-head">
          <div>
            <p className="portal-card-eyebrow">Recent Audit Trail</p>
            <h2>Latest Account Events</h2>
          </div>
        </div>

        {loading && !data ? (
          <p className="portal-muted">Fetching SQLite audit records...</p>
        ) : data && data.recentActivities.length > 0 ? (
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {data.recentActivities.map((row) => (
                  <tr key={row.id}>
                    <td className="portal-mono">{row.action}</td>
                    <td>
                      <span className="portal-cat-badge">{row.category}</span>
                    </td>
                    <td>{row.description}</td>
                    <td>{formatTimestamp(row.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="portal-muted">No recent events found for this account.</p>
        )}
      </section>
    </PortalLayout>
  );
}
