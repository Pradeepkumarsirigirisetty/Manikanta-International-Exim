import { z } from 'zod';
import { stripUnsafeMarkup } from '@/schemas/enquiry';

z.config({ jitless: true });

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SignupPayloadSchema = z
  .object({
    name: z
      .string()
      .transform((v) => stripUnsafeMarkup(v))
      .pipe(
        z
          .string()
          .min(2, 'Name must be at least 2 characters.')
          .max(100, 'Name cannot exceed 100 characters.'),
      ),
    email: z
      .string()
      .transform((v) => stripUnsafeMarkup(v).toLowerCase())
      .pipe(
        z
          .string()
          .min(1, 'Email is required.')
          .max(160, 'Email cannot exceed 160 characters.')
          .refine((v) => EMAIL_PATTERN.test(v), 'Enter a valid email address.'),
      ),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters.')
      .max(128, 'Password cannot exceed 128 characters.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const LoginPayloadSchema = z.object({
  email: z
    .string()
    .transform((v) => stripUnsafeMarkup(v).toLowerCase())
    .pipe(
      z
        .string()
        .min(1, 'Email is required.')
        .refine((v) => EMAIL_PATTERN.test(v), 'Enter a valid email address.'),
    ),
  password: z.string().min(1, 'Password is required.'),
});

export const ProfileUpdateFormSchema = z
  .object({
    name: z
      .string()
      .transform((v) => stripUnsafeMarkup(v))
      .pipe(
        z
          .string()
          .min(2, 'Name must be at least 2 characters.')
          .max(100, 'Name cannot exceed 100 characters.'),
      ),
    email: z
      .string()
      .transform((v) => stripUnsafeMarkup(v).toLowerCase())
      .pipe(
        z
          .string()
          .min(1, 'Email is required.')
          .max(160, 'Email cannot exceed 160 characters.')
          .refine((v) => EMAIL_PATTERN.test(v), 'Enter a valid email address.'),
      ),
    password: z.string().max(128, 'Password cannot exceed 128 characters.').optional().default(''),
    confirmPassword: z.string().optional().default(''),
  })
  .refine((data) => !data.password || data.password.length >= 6, {
    message: 'New password must be at least 6 characters.',
    path: ['password'],
  })
  .refine((data) => !data.password || data.password === data.confirmPassword, {
    message: 'New passwords do not match.',
    path: ['confirmPassword'],
  });

export type UserRole = 'user' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface ActivitySummaryItem {
  category: string;
  count: number;
}

export interface ActivityLogRecord {
  id: number;
  user_id: string;
  action: string;
  category: string;
  description: string;
  timestamp: string;
}

export interface SignupResponse {
  success: boolean;
  message: string;
  user: AuthUser;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  user: AuthUser;
}

export interface DashboardResponse {
  success: boolean;
  message: string;
  user: AuthUser;
  activitySummary: ActivitySummaryItem[];
  recentActivities: ActivityLogRecord[];
}

export interface ProfileResponse {
  success: boolean;
  message?: string;
  user: AuthUser;
}

export interface AdminRoleSummary {
  totalUsers: number;
  userCount: number;
  adminCount: number;
}

export interface AdminUsersResponse {
  success: boolean;
  count: number;
  totalMatching: number;
  page: number;
  limit: number;
  roleSummary: AdminRoleSummary | null;
  users: AuthUser[];
}

export interface AdminUserDetailResponse {
  success: boolean;
  user: AuthUser;
  recentActivities: ActivityLogRecord[];
}

export interface AdminAuditResponse {
  success: boolean;
  count: number;
  records: ActivityLogRecord[];
}
