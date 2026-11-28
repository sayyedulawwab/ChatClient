import { useEffect, useRef } from 'react';
import type { ConnectionStatus } from '../../contexts/chat';

/**
 * Runs `callback` when the hub comes back after being down (reconnecting or disconnected → connected).
 * It does not run on mount or on the first connect, which the initial load already covers.
 */
export const useOnReconnected = (status: ConnectionStatus, callback: () => void) => {
  const previousRef = useRef(status);
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  });

  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = status;
    if (status === 'connected' && (previous === 'reconnecting' || previous === 'disconnected')) {
      callbackRef.current();
    }
  }, [status]);
};
