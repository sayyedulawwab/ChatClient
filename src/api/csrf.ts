/**
 * ChatService rejects every request that changes data unless it carries this header. A page on another
 * origin can't add a custom header without a CORS preflight the API refuses, so the header proves the
 * request came from this app, not from a forged form or link.
 */
export const CSRF_HEADERS = { 'X-CSRF': '1' } as const;
