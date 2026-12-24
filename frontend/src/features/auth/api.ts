import { apiFetch } from '@/lib/api';
import type { UserProfile } from '@/stores/authStore';

export interface AuthSessionPayload {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: UserProfile;
}

export interface RegisterPayload {
  email: string;
  full_name: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface MessagePayload {
  message: string;
}

export function registerAccount(payload: RegisterPayload): Promise<AuthSessionPayload> {
  return apiFetch<AuthSessionPayload>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginAccount(payload: LoginPayload): Promise<AuthSessionPayload> {
  return apiFetch<AuthSessionPayload>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function refreshAuthSession(): Promise<AuthSessionPayload> {
  return apiFetch<AuthSessionPayload>(
    '/auth/refresh',
    { method: 'POST' },
    { skipRefresh: true },
  );
}

export function logoutAccount(): Promise<MessagePayload> {
  return apiFetch<MessagePayload>('/auth/logout', { method: 'POST' }, { skipRefresh: true });
}

export function updateProfile(fullName: string): Promise<UserProfile> {
  return apiFetch<UserProfile>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify({ full_name: fullName }),
  });
}

export function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<AuthSessionPayload> {
  return apiFetch<AuthSessionPayload>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
}

export function requestPasswordReset(email: string): Promise<MessagePayload> {
  return apiFetch<MessagePayload>('/auth/password-reset/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function confirmPasswordReset(token: string, newPassword: string): Promise<MessagePayload> {
  return apiFetch<MessagePayload>('/auth/password-reset/confirm', {
    method: 'POST',
    body: JSON.stringify({ token, new_password: newPassword }),
  });
}
