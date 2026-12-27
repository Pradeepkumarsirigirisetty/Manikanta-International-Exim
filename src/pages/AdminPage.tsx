import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  exportAdminAuditCsv,
  fetchAdminAudit,
  fetchAdminUserDetail,
  fetchAdminUsers,
} from '@/api/auth';
import { ApiClientError } from '@/api/client';
import { PortalLayout } from '@/components/auth/PortalLayout';
import { useAuth } from '@/context/AuthContext';
import { ForbiddenPage } from '@/pages/StatusPages';
import type {
  ActivityLogRecord,
  AdminRoleSummary,
  AdminUserDetailResponse,
  AuthUser,
  UserRole,
} from '@/schemas/auth';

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

export function AdminPage() {
  const { token, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'users' | 'audit'>('users');
  const [errorMessage, setErrorMessage] = useState('');

  // Registered users state
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | UserRole>('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'name' | 'email' | 'role'>('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [totalMatching, setTotalMatching] = useState(0);
  const [roleSummary, setRoleSummary] = useState<AdminRoleSummary | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(true);

  // User detail dialog state
  const [selectedDetail, setSelectedDetail] = useState<AdminUserDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const detailDialogRef = useRef<HTMLDialogElement>(null);

  // SQLite audit state
  const [auditCategory, setAuditCategory] = useState<'' | 'AUTH' | 'PROFILE' | 'ADMIN' | 'SYSTEM'>('');
  const [auditUserId, setAuditUserId] = useState('');
  const [auditRecords, setAuditRecords] = useState<ActivityLogRecord[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [auditReloadTick, setAuditReloadTick] = useState(0);

  const handleAuthError = useCallback(
    (error: unknown, fallback: string) => {
      if (error instanceof ApiClientError && error.status === 401) {
        logout();
        navigate('/login', {
          replace: true,
          state: { from: '/admin', notice: 'Admin session expired. Please sign in again.' },
        });
        return;
      }
      setErrorMessage(error instanceof ApiClientError ? error.userMessage : fallback);
    },
    [logout, navigate],
  );

  useEffect(() => {
    if (!isAuthenticated || !isAdmin || !token || activeTab !== 'users') return;
    let active = true;

    fetchAdminUsers(token, {
      search,
      role: roleFilter,
      sortBy,
      order,
      page,
      limit: 10,
    })
      .then((response) => {
        if (!active) return;
        setUsers(response.users);
        setTotalMatching(response.totalMatching);
        setRoleSummary(response.roleSummary);
        setErrorMessage('');
      })
      .catch((error: unknown) => {
        if (!active) return;
        handleAuthError(error, 'Unable to retrieve users.');
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, isAdmin, token, activeTab, search, roleFilter, sortBy, order, page, handleAuthError]);

  useEffect(() => {
    if (!isAuthenticated || !isAdmin || !token || activeTab !== 'audit') return;
    let active = true;

    fetchAdminAudit(token, {
      category: auditCategory,
      userId: auditUserId,
      limit: 100,
    })
      .then((response) => {
        if (!active) return;
        setAuditRecords(response.records);
        setErrorMessage('');
      })
      .catch((error: unknown) => {
        if (!active) return;
        handleAuthError(error, 'Unable to retrieve SQLite audit records.');
      })
      .finally(() => {
        if (active) setLoadingAudit(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, isAdmin, token, activeTab, auditCategory, auditUserId, auditReloadTick, handleAuthError]);

  useEffect(() => {
    const dialog = detailDialogRef.current;
    const isOpen = Boolean(selectedDetail);
    document.body.classList.toggle('modal-open', isOpen);
    window.dispatchEvent(new CustomEvent('mie-modal-state', { detail: { open: isOpen } }));
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
    return () => {
      document.body.classList.remove('modal-open');
      window.dispatchEvent(new CustomEvent('mie-modal-state', { detail: { open: false } }));
    };
  }, [selectedDetail]);

  if (!isAuthenticated || !token) {
    return <Navigate to="/login" replace state={{ from: '/admin' }} />;
  }

  if (!isAdmin) {
    return <ForbiddenPage />;
  }

  const openUserDetail = async (id: string) => {
    setLoadingDetail(true);
    setErrorMessage('');
    try {
      const detail = await fetchAdminUserDetail(token, id);
      setSelectedDetail(detail);
    } catch (error) {
      handleAuthError(error, 'Unable to load user details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    setErrorMessage('');
    try {
      const { blob, filename } = await exportAdminAuditCsv(token, {
        category: auditCategory,
        userId: auditUserId,
        limit: 1000,
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      handleAuthError(error, 'Unable to export CSV right now.');
    } finally {
      setExportingCsv(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalMatching / 10));

  return (
    <PortalLayout
      kicker="05 / Role-Based Administration"
      title="Admin Console."
      subtitle="Search registered MongoDB users, inspect account histories, and export SQLite audit streams."
    >
      {errorMessage && (
        <div className="portal-notice is-error" role="alert">
          <span>{errorMessage}</span>
        </div>
      )}

      {roleSummary && (
        <div className="portal-stat-grid is-three" data-reveal>
          <div className="portal-stat-tile">
            <span className="portal-stat-value">{roleSummary.totalUsers}</span>
            <span className="portal-stat-label">Total Accounts</span>
          </div>
          <div className="portal-stat-tile">
            <span className="portal-stat-value">{roleSummary.userCount}</span>
            <span className="portal-stat-label">Standard Users</span>
          </div>
          <div className="portal-stat-tile is-lavender">
            <span className="portal-stat-value">{roleSummary.adminCount}</span>
            <span className="portal-stat-label">Administrators</span>
          </div>
        </div>
      )}

      <div className="portal-tab-bar" role="tablist" aria-label="Administrator views" data-reveal>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          className={`portal-pill${activeTab === 'users' ? ' is-active' : ''}`}
          onClick={() => {
            setLoadingUsers(true);
            setActiveTab('users');
          }}
        >
          Registered Users
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          className={`portal-pill${activeTab === 'audit' ? ' is-active' : ''}`}
          onClick={() => {
            setLoadingAudit(true);
            setActiveTab('audit');
          }}
        >
          SQLite Audit Logs &amp; Export
        </button>
      </div>

      {activeTab === 'users' ? (
        <section className="portal-card" data-reveal>
          <div className="portal-filter-bar">
            <div className="field">
              <label htmlFor="admin-search">Search name or email</label>
              <input
                id="admin-search"
                type="search"
                placeholder="Search users..."
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="admin-role-filter">Role</label>
              <select
                id="admin-role-filter"
                value={roleFilter}
                onChange={(e) => {
                  setPage(1);
                  setRoleFilter(e.target.value as '' | UserRole);
                }}
              >
                <option value="">All roles</option>
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="admin-sort-by">Sort by</label>
              <select
                id="admin-sort-by"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'createdAt' | 'name' | 'email' | 'role')
                }
              >
                <option value="createdAt">Newest / Created</option>
                <option value="name">Name</option>
                <option value="email">Email</option>
                <option value="role">Role</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="admin-sort-order">Order</label>
              <select
                id="admin-sort-order"
                value={order}
                onChange={(e) => setOrder(e.target.value as 'asc' | 'desc')}
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </select>
            </div>
          </div>

          {loadingUsers ? (
            <p className="portal-muted">Loading users from MongoDB...</p>
          ) : users.length > 0 ? (
            <>
              <div className="portal-table-wrap">
                <table className="portal-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Created</th>
                      <th>Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((entry) => (
                      <tr key={entry.id}>
                        <td>
                          <strong>{entry.name}</strong>
                        </td>
                        <td>{entry.email}</td>
                        <td>
                          <span className={`portal-role-badge is-${entry.role}`}>
                            {entry.role.toUpperCase()}
                          </span>
                        </td>
                        <td>{formatTimestamp(entry.createdAt)}</td>
                        <td>
                          <button
                            type="button"
                            className="button button-outline button-small"
                            disabled={loadingDetail}
                            onClick={() => void openUserDetail(entry.id)}
                          >
                            View details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="portal-pagination">
                <span className="portal-muted">
                  Showing page {page} of {totalPages} ({totalMatching} matching users)
                </span>
                <div className="portal-form-actions">
                  <button
                    type="button"
                    className="button button-outline button-small"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p className="portal-muted">No users matched the current search and filter criteria.</p>
          )}
        </section>
      ) : (
        <section className="portal-card" data-reveal>
          <div className="portal-filter-bar is-audit">
            <div className="field">
              <label htmlFor="audit-category">Category</label>
              <select
                id="audit-category"
                value={auditCategory}
                onChange={(e) =>
                  setAuditCategory(e.target.value as '' | 'AUTH' | 'PROFILE' | 'ADMIN' | 'SYSTEM')
                }
              >
                <option value="">All categories</option>
                <option value="AUTH">AUTH</option>
                <option value="PROFILE">PROFILE</option>
                <option value="ADMIN">ADMIN</option>
                <option value="SYSTEM">SYSTEM</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="audit-user-id">Filter by User ID</label>
              <input
                id="audit-user-id"
                type="text"
                placeholder="Optional MongoDB user ID"
                value={auditUserId}
                onChange={(e) => setAuditUserId(e.target.value)}
              />
            </div>

            <div className="portal-audit-actions">
              <button
                type="button"
                className="button button-outline button-small"
                disabled={loadingAudit}
                onClick={() => {
                  setLoadingAudit(true);
                  setAuditReloadTick((t) => t + 1);
                }}
              >
                {loadingAudit ? 'Refreshing...' : 'Refresh logs'}
              </button>
              <button
                type="button"
                className="button button-small"
                disabled={exportingCsv}
                data-magnetic
                onClick={() => void handleExportCsv()}
              >
                {exportingCsv ? 'Streaming CSV...' : 'Export CSV'}
                <span aria-hidden="true">↗</span>
              </button>
            </div>
          </div>

          {loadingAudit ? (
            <p className="portal-muted">Querying SQLite activity logs...</p>
          ) : auditRecords.length > 0 ? (
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>User ID</th>
                    <th>Action</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {auditRecords.map((row) => (
                    <tr key={row.id}>
                      <td>#{row.id}</td>
                      <td className="portal-mono">{row.user_id}</td>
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
            <p className="portal-muted">No SQLite activity records matched this filter.</p>
          )}
        </section>
      )}

      <dialog
        ref={detailDialogRef}
        className="product-dialog portal-dialog"
        aria-labelledby="admin-user-detail-title"
        onCancel={(e) => {
          e.preventDefault();
          setSelectedDetail(null);
        }}
        onClick={(e) => {
          if (e.target === detailDialogRef.current) setSelectedDetail(null);
        }}
      >
        {selectedDetail && (
          <div className="modal-panel portal-dialog-panel">
            <button
              className="modal-close"
              type="button"
              aria-label="Close user details"
              onClick={() => setSelectedDetail(null)}
            >
              ×
            </button>
            <p className="section-kicker">User Inspection</p>
            <h3 id="admin-user-detail-title">{selectedDetail.user.name}</h3>
            <p className="portal-muted">
              {selectedDetail.user.email} ·{' '}
              <span className={`portal-role-badge is-${selectedDetail.user.role}`}>
                {selectedDetail.user.role.toUpperCase()}
              </span>
            </p>
            <p className="portal-mono portal-detail-id">ID: {selectedDetail.user.id}</p>

            <h4 className="portal-detail-heading">Recent SQLite Activity</h4>
            {selectedDetail.recentActivities.length > 0 ? (
              <ul className="portal-detail-list">
                {selectedDetail.recentActivities.map((act) => (
                  <li key={act.id}>
                    <strong className="portal-mono">{act.action}</strong>
                    <span>{act.description}</span>
                    <small>{formatTimestamp(act.timestamp)}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="portal-muted">No recorded SQLite events for this user.</p>
            )}
          </div>
        )}
      </dialog>
    </PortalLayout>
  );
}
