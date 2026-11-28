const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export const formatDayLabel = (iso: string) => {
  const date = new Date(iso);
  const today = startOfDay(new Date());
  const day = startOfDay(date);
  const oneDay = 24 * 60 * 60 * 1000;
  if (day === today) return 'Today';
  if (day === today - oneDay) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: new Date().getFullYear() === date.getFullYear() ? undefined : 'numeric',
  });
};

export const isSameDay = (a: string, b: string) => startOfDay(new Date(a)) === startOfDay(new Date(b));

/** Short relative label for sidebar previews. */
export const formatShort = (iso: string) =>
  isSameDay(iso, new Date().toISOString())
    ? formatTime(iso)
    : new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const AVATAR_HUES = [210, 260, 330, 20, 145, 185, 40, 290];

export const avatarHue = (seed: string | number) => {
  const text = String(seed);
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return AVATAR_HUES[Math.abs(hash) % AVATAR_HUES.length];
};

export const pluralize = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
