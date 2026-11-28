import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../../api/errors';
import type { Message, MessagePage } from '../../api/types';

export const PAGE_SIZE = 50;

const mergeUnique = (older: Message[], newer: Message[]) => {
  const byId = new Map<string, Message>();
  for (const message of [...older, ...newer]) {
    if (!byId.has(message.id)) byId.set(message.id, message);
  }
  return [...byId.values()].sort(
    (a, b) => new Date(a.createdOn).getTime() - new Date(b.createdOn).getTime(),
  );
};

/**
 * Paged history for one thread. `key` identifies the thread; changing it reloads.
 * Page 1 is the newest messages; each page comes oldest-first.
 */
export const useMessageThread = (key: string, fetchPage: (page: number, pageSize: number) => Promise<MessagePage>) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  /** The initial load failed: the thread is unusable. */
  const [error, setError] = useState<string | null>(null);
  /** Loading older messages failed: the thread still works. */
  const [olderError, setOlderError] = useState<string | null>(null);
  const pageRef = useRef(1);
  // Bumped whenever the thread changes, so results for an earlier thread are dropped.
  const generationRef = useRef(0);
  const fetchRef = useRef(fetchPage);
  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  useEffect(() => {
    const generation = ++generationRef.current;
    setMessages([]);
    setHasMore(false);
    setLoading(true);
    setLoadingOlder(false);
    setError(null);
    setOlderError(null);
    pageRef.current = 1;
    fetchRef
      .current(1, PAGE_SIZE)
      .then((page) => {
        if (generation !== generationRef.current) return;
        // Live messages may already have arrived while loading.
        setMessages((live) => mergeUnique(page.messages, live));
        setHasMore(page.hasMore);
      })
      .catch((err: unknown) => {
        if (generation === generationRef.current) setError(getErrorMessage(err, 'Could not load messages.'));
      })
      .finally(() => {
        if (generation === generationRef.current) setLoading(false);
      });
    // No cleanup needed: the next thread's run bumps the generation, which drops this one's results.
  }, [key]);

  const loadOlder = useCallback(async () => {
    if (loadingOlder || !hasMore) return;
    const generation = generationRef.current;
    setLoadingOlder(true);
    setOlderError(null);
    try {
      const next = pageRef.current + 1;
      const page = await fetchRef.current(next, PAGE_SIZE);
      if (generation !== generationRef.current) return;
      pageRef.current = next;
      setMessages((current) => mergeUnique(page.messages, current));
      setHasMore(page.hasMore);
    } catch (err) {
      if (generation === generationRef.current) setOlderError(getErrorMessage(err, 'Could not load older messages.'));
    } finally {
      if (generation === generationRef.current) setLoadingOlder(false);
    }
  }, [hasMore, loadingOlder]);

  /** Refetches the newest page and merges it in, e.g. to pick up messages missed while disconnected. */
  const refresh = useCallback(async () => {
    const generation = generationRef.current;
    try {
      const page = await fetchRef.current(1, PAGE_SIZE);
      if (generation !== generationRef.current) return;
      setMessages((current) => mergeUnique(current, page.messages));
      setError(null);
    } catch (err) {
      console.warn('Could not refresh messages', err);
    }
  }, []);

  const append = useCallback((message: Message) => {
    setMessages((current) => (current.some((m) => m.id === message.id) ? current : [...current, message]));
  }, []);

  return { messages, hasMore, loading, loadingOlder, error, olderError, loadOlder, refresh, append };
};
