import { toApiError } from './errors';

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** openapi-fetch resolves with `{ data, error }` instead of throwing; this returns the data or throws an ApiError. */
export const unwrap = <T>({ data, error, response }: FetchResult<T>): T => {
  if (error !== undefined || !response.ok) throw toApiError(response.status, error);
  return data as T;
};
