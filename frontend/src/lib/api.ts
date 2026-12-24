const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = 'api_error') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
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

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    let code = `http_${response.status}`;
    try {
      const data = (await response.json()) as {
        error?: { code?: string; message?: string };
        status?: string;
        database?: string;
      };
      if (data.error?.message) {
        message = data.error.message;
        code = data.error.code ?? code;
      } else if (data.status === 'degraded') {
        message = `Service degraded (database: ${data.database ?? 'unknown'})`;
        code = 'service_degraded';
      }
    } catch {
      // Preserve fallback message if body is not JSON.
    }
    throw new ApiError(message, response.status, code);
  }

  return (await response.json()) as T;
}

export function fetchHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>('/health');
}

export function fetchResumeSchemaV1(): Promise<ResumeSchemaDocument> {
  return apiFetch<ResumeSchemaDocument>('/schema/v1');
}
