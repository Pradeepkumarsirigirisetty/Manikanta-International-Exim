import { apiBlobRequest, apiRequest } from '@/api/client';
import type {
  AdminAuditResponse,
  AdminUserDetailResponse,
  AdminUsersResponse,
  DashboardResponse,
  LoginResponse,
  ProfileResponse,
  SignupResponse,
  UserRole,
} from '@/schemas/auth';

export async function signupUser(payload: { name: string; email: string; password: string }): Promise<SignupResponse> {
  return apiRequest<SignupResponse>('/signup', {
    method: 'POST',
    body: payload,
    useServerErrorMessage: true,
  });
}

export async function loginUser(payload: { email: string; password: string }): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/login', {
    method: 'POST',
    body: payload,
    useServerErrorMessage: true,
  });
}

export async function fetchDashboard(token: string): Promise<DashboardResponse> {
  return apiRequest<DashboardResponse>('/dashboard', {
    method: 'GET',
    token,
    retries: 0,
    useServerErrorMessage: true,
  });
}

export async function fetchProfile(token: string): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>('/users/me', {
    method: 'GET',
    token,
    retries: 0,
    useServerErrorMessage: true,
  });
}

export async function updateProfile(
  token: string,
  payload: { name?: string; email?: string; password?: string },
): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>('/users/me', {
    method: 'PATCH',
    token,
    body: payload,
    useServerErrorMessage: true,
  });
}

export async function deleteAccount(token: string): Promise<void> {
  await apiRequest<void>('/users/me', {
    method: 'DELETE',
    token,
    useServerErrorMessage: true,
  });
}

export interface AdminUsersQuery {
  search?: string;
  role?: '' | UserRole;
  sortBy?: 'createdAt' | 'updatedAt' | 'name' | 'email' | 'role';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export async function fetchAdminUsers(token: string, query: AdminUsersQuery = {}): Promise<AdminUsersResponse> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set('search', query.search.trim());
  if (query.role) params.set('role', query.role);
  if (query.sortBy) params.set('sortBy', query.sortBy);
  if (query.order) params.set('order', query.order);
  if (query.page) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));

  const qs = params.toString();
  return apiRequest<AdminUsersResponse>(`/admin/users${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    token,
    retries: 0,
    useServerErrorMessage: true,
  });
}

export async function fetchAdminUserDetail(token: string, id: string): Promise<AdminUserDetailResponse> {
  return apiRequest<AdminUserDetailResponse>(`/admin/users/${encodeURIComponent(id)}`, {
    method: 'GET',
    token,
    retries: 0,
    useServerErrorMessage: true,
  });
}

export interface AdminAuditQuery {
  userId?: string;
  action?: string;
  category?: '' | 'AUTH' | 'PROFILE' | 'ADMIN' | 'SYSTEM';
  limit?: number;
}

export async function fetchAdminAudit(token: string, query: AdminAuditQuery = {}): Promise<AdminAuditResponse> {
  const params = new URLSearchParams();
  if (query.userId?.trim()) params.set('userId', query.userId.trim());
  if (query.action?.trim()) params.set('action', query.action.trim());
  if (query.category) params.set('category', query.category);
  if (query.limit) params.set('limit', String(query.limit));

  const qs = params.toString();
  return apiRequest<AdminAuditResponse>(`/admin/audit${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    token,
    retries: 0,
    useServerErrorMessage: true,
  });
}

export async function exportAdminAuditCsv(
  token: string,
  query: AdminAuditQuery = {},
): Promise<{ blob: Blob; filename: string }> {
  const params = new URLSearchParams();
  if (query.userId?.trim()) params.set('userId', query.userId.trim());
  if (query.action?.trim()) params.set('action', query.action.trim());
  if (query.category) params.set('category', query.category);
  if (query.limit) params.set('limit', String(query.limit));

  const qs = params.toString();
  return apiBlobRequest(`/admin/audit/export${qs ? `?${qs}` : ''}`, { token });
}
