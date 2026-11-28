import { Fragment, ReactNode, useLayoutEffect, useRef } from 'react';
import type { Message } from '../../api/types';
import { formatDayLabel, formatTime, isSameDay } from '../../lib/format';
import { Avatar } from '../ui/Avatar';
import { typingText } from './useTypingUsers';

const GROUP_WINDOW_MS = 5 * 60 * 1000;

interface MessageListProps {
  messages: Message[];
  myId: string;
  hasMore: boolean;
  loading: boolean;
  loadingOlder: boolean;
  error: string | null;
  olderError: string | null;
  typingNames: string[];
  onLoadOlder: () => void;
  emptyState: ReactNode;
}

const startsGroup = (message: Message, previous: Message | undefined) =>
  !previous ||
  previous.senderId !== message.senderId ||
  !isSameDay(previous.createdOnUtc, message.createdOnUtc) ||
  new Date(message.createdOnUtc).getTime() - new Date(previous.createdOnUtc).getTime() > GROUP_WINDOW_MS;

const MessageList = ({
  messages,
  myId,
  hasMore,
  loading,
  loadingOlder,
  error,
  olderError,
  typingNames,
  onLoadOlder,
  emptyState,
}: MessageListProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const previousRef = useRef<{ firstId?: string; lastId?: string; scrollHeight: number }>({ scrollHeight: 0 });

  // Keep the view pinned: stay put when older messages are prepended, follow new ones when at the bottom.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const previous = previousRef.current;
    const first = messages[0];
    const last = messages[messages.length - 1];

    if (previous.lastId === undefined && last) {
      el.scrollTop = el.scrollHeight;
    } else if (first && previous.firstId && first.id !== previous.firstId && last?.id === previous.lastId) {
      el.scrollTop += el.scrollHeight - previous.scrollHeight;
    } else if (last && last.id !== previous.lastId && (nearBottomRef.current || last.senderId === myId)) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }

    previousRef.current = { firstId: first?.id, lastId: last?.id, scrollHeight: el.scrollHeight };
  }, [messages, myId]);

  // Typing indicator appearing should not hide the latest message.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [typingNames.length]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  return (
    <div className="message-scroll" ref={scrollRef} onScroll={onScroll}>
      <div className="message-list" role="log" aria-live="polite" aria-relevant="additions">
        {hasMore && (
          <div className="load-older">
            <button type="button" className="button button-small" onClick={onLoadOlder} disabled={loadingOlder}>
              {loadingOlder ? 'Loading…' : 'Load older messages'}
            </button>
          </div>
        )}
        {(error || olderError) && (
          <p className="alert alert-error" role="alert">
            {error ?? olderError}
          </p>
        )}
        {loading && messages.length === 0 ? (
          <div className="message-skeleton" aria-label="Loading messages">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton-row">
                <span className="skeleton-avatar" />
                <span className="skeleton-lines">
                  <span />
                  <span />
                </span>
              </div>
            ))}
          </div>
        ) : messages.length === 0 && !error ? (
          <div className="thread-empty">{emptyState}</div>
        ) : (
          messages.map((message, index) => {
            const previous = messages[index - 1];
            const newDay = !previous || !isSameDay(previous.createdOnUtc, message.createdOnUtc);
            const grouped = !startsGroup(message, previous);
            const mine = message.senderId === myId;
            return (
              <Fragment key={message.id}>
                {newDay && (
                  <div className="day-divider">
                    <span>{formatDayLabel(message.createdOnUtc)}</span>
                  </div>
                )}
                <div className={`message ${mine ? 'is-mine' : ''} ${grouped ? 'is-grouped' : ''}`}>
                  <div className="message-gutter">
                    {!grouped ? (
                      <Avatar name={message.senderName} seed={message.senderId} size="sm" />
                    ) : (
                      <time className="message-hover-time" dateTime={message.createdOnUtc}>
                        {formatTime(message.createdOnUtc)}
                      </time>
                    )}
                  </div>
                  <div className="message-body">
                    {!grouped && (
                      <div className="message-meta">
                        <strong>{mine ? 'You' : message.senderName}</strong>
                        <time dateTime={message.createdOnUtc}>{formatTime(message.createdOnUtc)}</time>
                      </div>
                    )}
                    <p className="message-content">{message.content}</p>
                  </div>
                </div>
              </Fragment>
            );
          })
        )}
      </div>
      <div className="typing-indicator" aria-live="polite">
        {typingNames.length > 0 && (
          <>
            <span className="typing-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {typingText(typingNames)}
          </>
        )}
      </div>
    </div>
  );
};

export default MessageList;
