const rawApiUrl: string = import.meta.env.VITE_API_URL || 'http://localhost:5223';

/** ChatService origin, without a trailing slash. */
export const API_URL = rawApiUrl.replace(/\/+$/, '');

export const HUB_URL = `${API_URL}/chat`;
