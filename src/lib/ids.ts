const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True if the value looks like an id (a GUID string), so a bad route param can be rejected before any request. */
export const isGuid = (value: string | undefined): value is string => value !== undefined && GUID.test(value);
