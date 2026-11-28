import { useCallback, useEffect, useState } from 'react';

const TYPING_TTL_MS = 3000;

interface TypingEntry {
  username: string;
  expiresAt: number;
}

/** Who is typing in the current thread; entries expire after a few seconds without a new event. */
export const useTypingUsers = (threadKey: string) => {
  const [typing, setTyping] = useState<Record<number, TypingEntry>>({});

  useEffect(() => {
    setTyping({});
  }, [threadKey]);

  const hasEntries = Object.keys(typing).length > 0;

  useEffect(() => {
    if (!hasEntries) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setTyping((current) => {
        const next: Record<number, TypingEntry> = {};
        let changed = false;
        for (const [id, entry] of Object.entries(current)) {
          if (entry.expiresAt > now) next[Number(id)] = entry;
          else changed = true;
        }
        return changed ? next : current;
      });
    }, 500);
    return () => window.clearInterval(interval);
  }, [hasEntries]);

  const add = useCallback((userId: number, username: string) => {
    setTyping((current) => ({ ...current, [userId]: { username, expiresAt: Date.now() + TYPING_TTL_MS } }));
  }, []);

  const remove = useCallback((userId: number) => {
    setTyping((current) => {
      if (!current[userId]) return current;
      const next = { ...current };
      delete next[userId];
      return next;
    });
  }, []);

  const names = Object.values(typing).map((entry) => entry.username);

  return { names, add, remove };
};

export const typingText = (names: string[]) => {
  if (names.length === 0) return '';
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more are typing…`;
};
