import axios from 'axios';
import { API_URL } from '../config';
import { TOKEN_KEY } from '../auth/token';

const apiClient = axios.create({
  baseURL: `${API_URL}/api`,
});

let unauthorizedHandler: (() => void) | null = null;

/** Registered by AuthProvider: called when a request (other than login) gets a 401. */
export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  unauthorizedHandler = handler;
};

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? '';
      if (!url.includes('/users/login')) {
        unauthorizedHandler?.();
      }
    }
    return Promise.reject(error);
  },
);

export default apiClient;
