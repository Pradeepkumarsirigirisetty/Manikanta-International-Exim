export type ApiErrorCode = 'CONFIG_ERROR' | 'TIMEOUT' | 'NETWORK_ERROR' | 'HTTP_ERROR' | 'INVALID_RESPONSE';

export class ApiClientError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;
  readonly userMessage: string;
  readonly details?: string[];

  constructor(code: ApiErrorCode, userMessage: string, status?: number, details?: string[]) {
    super(userMessage);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.userMessage = userMessage;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  return typeof configured === 'string' ? configured.trim().replace(/\/+$/, '') : '';
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string;
  timeoutMs?: number;
  retries?: number;
  useServerErrorMessage?: boolean;
};

type ServerErrorShape = {
  message?: unknown;
  errors?: unknown;
};

async function parseErrorPayload(response: Response): Promise<{ message?: string; details?: string[] }> {
  try {
    const parsed = (await response.json()) as ServerErrorShape;
    const message = typeof parsed.message === 'string' && parsed.message.trim() ? parsed.message.trim() : undefined;
    const details = Array.isArray(parsed.errors)
      ? parsed.errors.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : undefined;
    return { message, details };
  } catch {
    return {};
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new ApiClientError('CONFIG_ERROR', 'Backend API origin is not configured.');
  }

  const method = options.method ?? 'GET';
  const maxAttempts = method === 'GET' ? Math.max(1, (options.retries ?? 2) + 1) : 1;
  const timeoutMs = options.timeoutMs ?? 10000;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${cleanPath}`;

  let lastError: ApiClientError | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }
      if (options.token) {
        headers.Authorization = `Bearer ${options.token}`;
      }

      const response = await fetch(url, {
        method,
        credentials: 'omit',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      window.clearTimeout(timer);

      if (!response.ok) {
        const retryable = method === 'GET' && response.status >= 500 && attempt < maxAttempts;
        const parsedError = options.useServerErrorMessage ? await parseErrorPayload(response) : {};
        const fallbackMessage =
          response.status === 429
            ? 'Too many requests. Please wait a moment before trying again.'
            : 'The service could not process your request right now.';

        lastError = new ApiClientError(
          'HTTP_ERROR',
          parsedError.message ?? fallbackMessage,
          response.status,
          parsedError.details,
        );
        if (retryable) {
          await new Promise((resolve) => window.setTimeout(resolve, 250 * attempt));
          continue;
        }
        throw lastError;
      }

      if (response.status === 204) {
        return undefined as T;
      }

      const data: unknown = await response.json().catch(() => {
        throw new ApiClientError('INVALID_RESPONSE', 'Received an unexpected response format.');
      });
      return data as T;
    } catch (error) {
      window.clearTimeout(timer);
      if (error instanceof ApiClientError) {
        throw error;
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        lastError = new ApiClientError('TIMEOUT', 'The request timed out. Please try again.');
      } else {
        lastError = new ApiClientError('NETWORK_ERROR', 'Unable to reach the backend server right now.');
      }
      if (method === 'GET' && attempt < maxAttempts) {
        await new Promise((resolve) => window.setTimeout(resolve, 250 * attempt));
        continue;
      }
      throw lastError;
    }
  }

  throw lastError ?? new ApiClientError('NETWORK_ERROR', 'Unable to complete the request.');
}

export async function apiBlobRequest(
  path: string,
  options: { token: string; timeoutMs?: number },
): Promise<{ blob: Blob; filename: string }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new ApiClientError('CONFIG_ERROR', 'Backend API origin is not configured.');
  }

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);

  try {
    const response = await fetch(`${baseUrl}${cleanPath}`, {
      method: 'GET',
      credentials: 'omit',
      headers: {
        Accept: 'text/csv, application/json',
        Authorization: `Bearer ${options.token}`,
      },
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (!response.ok) {
      const parsedError = await parseErrorPayload(response);
      throw new ApiClientError(
        'HTTP_ERROR',
        parsedError.message ?? 'Unable to export activity logs right now.',
        response.status,
        parsedError.details,
      );
    }

    const disposition = response.headers.get('Content-Disposition') ?? '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    const filename = match?.[1] || 'manikanta-exim-activity-audit.csv';
    const blob = await response.blob();
    return { blob, filename };
  } catch (error) {
    window.clearTimeout(timer);
    if (error instanceof ApiClientError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiClientError('TIMEOUT', 'The CSV export request timed out.');
    }
    throw new ApiClientError('NETWORK_ERROR', 'Unable to reach the backend server right now.');
  }
}
