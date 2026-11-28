import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './errors';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // The hub pushes live changes, and a hub reconnect invalidates everything, so focus refetches add little.
      refetchOnWindowFocus: false,
      // Don't retry client errors (404, 403, ...); retry network and server errors once.
      retry: (failureCount, error) =>
        failureCount < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});
