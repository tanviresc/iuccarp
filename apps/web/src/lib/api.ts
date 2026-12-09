import type { ErrorCode } from '@iuccarp/shared';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: ErrorCode | string;
  public readonly details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function safeParseJson(text: string): Record<string, unknown> | null {
  if (!text) return {};
  try {
    const data = JSON.parse(text) as unknown;
    return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
  } catch {
    return null;
  }
}

async function handleApiResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const parsed = safeParseJson(text);

  if (parsed === null) {
    throw new ApiError(
      response.status || 500,
      'INTERNAL_ERROR',
      response.status >= 500
        ? 'API server returned an unexpected response. Make sure the backend server and database are running.'
        : response.statusText || 'Unexpected response format'
    );
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      typeof parsed.code === 'string' ? parsed.code : 'INTERNAL_ERROR',
      typeof parsed.message === 'string'
        ? parsed.message
        : response.statusText || 'Request failed',
      typeof parsed.details === 'object' && parsed.details !== null
        ? (parsed.details as Record<string, unknown>)
        : undefined
    );
  }

  return parsed as T;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers,
  });

  return handleApiResponse<T>(response);
}

export async function apiUploadFetch<T>(path: string, formData: FormData): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: formData,
  });

  return handleApiResponse<T>(response);
}
