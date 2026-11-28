/** RFC 9457 ProblemDetails as ChatService sends it. `code` is the stable error name, e.g. `Room.NotMember`. */
export interface Problem {
  type?: string | null;
  title?: string | null;
  status?: number | null;
  detail?: string | null;
  code?: string | null;
  /** Validation failures: `code` is the PascalCase field name. */
  errors?: { code: string; detail: string }[] | null;
}

/** Thrown for any non-2xx REST response. */
export class ApiError extends Error {
  readonly status: number;
  readonly problem: Problem | null;

  constructor(status: number, problem: Problem | null) {
    super(problem?.detail || problem?.title || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }
}

const isProblem = (value: unknown): value is Problem => typeof value === 'object' && value !== null;

/** Builds an ApiError from an openapi-fetch error body (parsed JSON, or text for non-JSON bodies). */
export const toApiError = (status: number, body: unknown): ApiError => new ApiError(status, isProblem(body) ? body : null);

export const getStatus = (error: unknown): number | null => (error instanceof ApiError ? error.status : null);

/** The stable error name (e.g. `Room.InvalidPassword`), if the error is an API error that carries one. */
export const getErrorCode = (error: unknown): string | null =>
  error instanceof ApiError ? error.problem?.code ?? null : null;

/** True if the request never got a response (offline, server down, CORS). fetch rejects with a TypeError. */
export const isNetworkError = (error: unknown): boolean => error instanceof TypeError;

/** One readable message for any thrown value (API error, network error, hub error, Error). */
export const getErrorMessage = (error: unknown, fallback = 'Something went wrong'): string => {
  if (error instanceof ApiError) {
    const details = error.problem?.errors?.map((e) => e.detail).filter(Boolean) ?? [];
    if (details.length > 0) return details.join(' ');
    return error.problem?.detail || fallback;
  }
  if (isNetworkError(error)) return 'Cannot reach the server. Is ChatService running?';
  if (error instanceof Error && error.message) {
    // SignalR HubException messages look like "An unexpected error occurred invoking 'X' on the server. HubException: <message>"
    const marker = 'HubException: ';
    const index = error.message.indexOf(marker);
    return index >= 0 ? error.message.slice(index + marker.length) : error.message;
  }
  return fallback;
};

/** True for a validation failure that carries per-field errors. */
export const hasFieldErrors = (error: unknown): boolean =>
  error instanceof ApiError && (error.problem?.errors?.length ?? 0) > 0;

/** Validation errors keyed by field name (lower-camel, e.g. `email`), for showing next to inputs. */
export const getFieldErrors = (error: unknown): Record<string, string> => {
  const result: Record<string, string> = {};
  if (!(error instanceof ApiError)) return result;
  for (const e of error.problem?.errors ?? []) {
    const key = e.code.charAt(0).toLowerCase() + e.code.slice(1);
    result[key] = result[key] ? `${result[key]} ${e.detail}` : e.detail;
  }
  return result;
};
