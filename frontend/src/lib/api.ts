import { useAuthStore, type UserProfile } from '@/stores/authStore';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';
const CSRF_COOKIE_NAME = 'resutex_csrf_token';
const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const NO_REFRESH_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/password-reset/request',
  '/auth/password-reset/confirm',
]);

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, status: number, code = 'api_error', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  environment: string;
  database: 'connected' | 'disconnected';
  timestamp: string;
}

export interface ResumeSchemaDocument {
  $schema: string;
  $id?: string;
  title?: string;
  description?: string;
  properties?: {
    schemaVersion?: { const?: string };
  };
  $defs?: Record<string, unknown>;
}

interface RefreshResponse {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: UserProfile;
}

export function getCookieValue(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }
  const encodedPrefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(encodedPrefix)) {
      return decodeURIComponent(trimmed.slice(encodedPrefix.length));
    }
  }
  return null;
}

let inFlightRefresh: Promise<boolean> | null = null;

export async function tryRefreshAccessToken(): Promise<boolean> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }
  inFlightRefresh = (async () => {
    try {
      const csrfToken = getCookieValue(CSRF_COOKIE_NAME);
      if (!csrfToken) {
        useAuthStore.getState().clearSession();
        return false;
      }
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-CSRF-Token': csrfToken,
        },
      });
      if (!response.ok) {
        useAuthStore.getState().clearSession();
        return false;
      }
      const data = (await response.json()) as RefreshResponse;
      useAuthStore.getState().setSession(data.access_token, data.user);
      return true;
    } catch {
      useAuthStore.getState().clearSession();
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let message = `Request failed with status ${response.status}`;
  let code = `http_${response.status}`;
  let details: unknown = undefined;
  try {
    const data = (await response.json()) as {
      error?: { code?: string; message?: string; details?: unknown };
      status?: string;
      database?: string;
    };
    if (data.error?.message) {
      message = data.error.message;
      code = data.error.code ?? code;
      details = data.error.details;
    } else if (data.status === 'degraded') {
      message = `Service degraded (database: ${data.database ?? 'unknown'})`;
      code = 'service_degraded';
    }
  } catch {
    // Keep fallback error message when response body is not JSON.
  }
  return new ApiError(message, response.status, code, details);
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  options?: { skipRefresh?: boolean },
): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const headers = new Headers(init?.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const accessToken = useAuthStore.getState().accessToken;
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  if (MUTATING_METHODS.has(method)) {
    const csrfToken = getCookieValue(CSRF_COOKIE_NAME);
    if (csrfToken && !headers.has('X-CSRF-Token')) {
      headers.set('X-CSRF-Token', csrfToken);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  });

  if (
    response.status === 401 &&
    !options?.skipRefresh &&
    !NO_REFRESH_PATHS.has(path)
  ) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      return apiFetch<T>(path, init, { skipRefresh: true });
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export interface BinaryResponse {
  blob: Blob;
  arrayBuffer: ArrayBuffer;
  filename: string | null;
  etag: string | null;
  contentType: string;
}

function parseFilenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const match = /filename="([^"]+)"/i.exec(header);
  if (match?.[1]) return match[1];
  const bare = /filename=([^;\s]+)/i.exec(header);
  return bare?.[1]?.replace(/^"|"$/g, '') ?? null;
}

export async function apiFetchBinary(
  path: string,
  init?: RequestInit,
  options?: { skipRefresh?: boolean },
): Promise<BinaryResponse> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const headers = new Headers(init?.headers);

  const accessToken = useAuthStore.getState().accessToken;
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  if (MUTATING_METHODS.has(method)) {
    const csrfToken = getCookieValue(CSRF_COOKIE_NAME);
    if (csrfToken && !headers.has('X-CSRF-Token')) {
      headers.set('X-CSRF-Token', csrfToken);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && !options?.skipRefresh && !NO_REFRESH_PATHS.has(path)) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      return apiFetchBinary(path, init, { skipRefresh: true });
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const contentType = response.headers.get('Content-Type') ?? 'application/octet-stream';
  const arrayBuffer = await response.arrayBuffer();
  const blob = new Blob([arrayBuffer], { type: contentType });
  return {
    blob,
    arrayBuffer,
    filename: parseFilenameFromDisposition(response.headers.get('Content-Disposition')),
    etag: response.headers.get('ETag'),
    contentType,
  };
}

export function fetchHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>('/health', undefined, { skipRefresh: true });
}

export function fetchResumeSchemaV1(): Promise<ResumeSchemaDocument> {
  return apiFetch<ResumeSchemaDocument>('/schema/v1', undefined, { skipRefresh: true });
}
