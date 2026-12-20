export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export interface HttpLog {
  id: number;
  method: string;
  path: string;
  sentAuthHeader: boolean;
  status: number | 'NETWORK_ERROR';
  requestBody?: unknown;
  responseBody?: unknown;
  timestamp: string;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number | 'NETWORK_ERROR';
  data: T | null;
  errorMessage: string | null;
  log: HttpLog;
}

let logSeq = 1;

export async function apiRequest<T>(
  method: string,
  path: string,
  options?: {
    token?: string | null;
    body?: unknown;
  }
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  const sentAuthHeader = Boolean(options?.token);

  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  try {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const text = await res.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    const log: HttpLog = {
      id: logSeq++,
      method,
      path,
      sentAuthHeader,
      status: res.status,
      requestBody: options?.body,
      responseBody: parsed,
      timestamp: new Date().toLocaleTimeString(),
    };

    const errorMessage =
      !res.ok && typeof parsed === 'object' && parsed !== null && 'error' in parsed
        ? String((parsed as { error: unknown }).error)
        : !res.ok
          ? `HTTP ${res.status}`
          : null;

    return {
      ok: res.ok,
      status: res.status,
      data: res.ok ? (parsed as T) : null,
      errorMessage,
      log,
    };
  } catch {
    const log: HttpLog = {
      id: logSeq++,
      method,
      path,
      sentAuthHeader,
      status: 'NETWORK_ERROR',
      requestBody: options?.body,
      responseBody: { error: `Backend unavailable at ${API_URL}` },
      timestamp: new Date().toLocaleTimeString(),
    };

    return {
      ok: false,
      status: 'NETWORK_ERROR',
      data: null,
      errorMessage: `Backend unavailable at ${API_URL}`,
      log,
    };
  }
}
