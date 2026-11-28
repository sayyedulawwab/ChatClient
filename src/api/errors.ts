import axios from 'axios';
import type { ApiError } from './types';

const isApiError = (value: unknown): value is ApiError =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as ApiError).description === 'string';

/** The API error body, if the error carries one. */
export const getApiError = (error: unknown): ApiError | null => {
  if (axios.isAxiosError(error) && isApiError(error.response?.data)) {
    return error.response.data;
  }
  return null;
};

export const getStatus = (error: unknown): number | null =>
  axios.isAxiosError(error) ? error.response?.status ?? null : null;

/** One readable message for any thrown value (axios error, hub error, Error). */
export const getErrorMessage = (error: unknown, fallback = 'Something went wrong'): string => {
  const apiError = getApiError(error);
  if (apiError) {
    if (apiError.errors && apiError.errors.length > 0) {
      return apiError.errors.map((e) => e.description).join(' ');
    }
    return apiError.description || fallback;
  }
  if (axios.isAxiosError(error)) {
    return error.response ? fallback : 'Cannot reach the server. Is ChatService running?';
  }
  if (error instanceof Error && error.message) {
    // SignalR HubException messages look like "An unexpected error occurred invoking 'X' on the server. HubException: <message>"
    const marker = 'HubException: ';
    const index = error.message.indexOf(marker);
    return index >= 0 ? error.message.slice(index + marker.length) : error.message;
  }
  return fallback;
};

/** Validation errors keyed by field name (lower-cased first letter), for showing next to inputs. */
export const getFieldErrors = (error: unknown): Record<string, string> => {
  const apiError = getApiError(error);
  const result: Record<string, string> = {};
  for (const e of apiError?.errors ?? []) {
    const key = e.name.charAt(0).toLowerCase() + e.name.slice(1);
    result[key] = result[key] ? `${result[key]} ${e.description}` : e.description;
  }
  return result;
};
