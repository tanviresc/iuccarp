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

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};

  if (!response.ok) {
    throw new ApiError(
      response.status,
      typeof parsed.code === 'string' ? parsed.code : 'INTERNAL_ERROR',
      typeof parsed.message === 'string' ? parsed.message : response.statusText,
      typeof parsed.details === 'object' && parsed.details !== null
        ? (parsed.details as Record<string, unknown>)
        : undefined
    );
  }

  return parsed as T;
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

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};

  if (!response.ok) {
    throw new ApiError(
      response.status,
      typeof parsed.code === 'string' ? parsed.code : 'INTERNAL_ERROR',
      typeof parsed.message === 'string' ? parsed.message : response.statusText,
      typeof parsed.details === 'object' && parsed.details !== null
        ? (parsed.details as Record<string, unknown>)
        : undefined
    );
  }

  return parsed as T;
}
