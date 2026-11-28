import { useCallback, useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getDirectMessages } from '../../api/conversations';
import type { Message } from '../../api/types';
import { useSession } from '../../contexts/auth';
import { useChat, useHubEvent } from '../../contexts/chat';
import { useShell } from '../../lib/shell';
import Composer from '../Chat/Composer';
import MessageList from '../Chat/MessageList';
import { useMessageThread } from '../Chat/useMessageThread';
import { useOnReconnected } from '../Chat/useOnReconnected';
import { useTypingUsers } from '../Chat/useTypingUsers';
import { Avatar } from '../ui/Avatar';
import { MenuIcon } from '../ui/Icons';

/** Validates the route before any request goes out, and remounts the thread per partner. */
const DirectView = () => {
  const params = useParams<{ userId: string }>();
  const partnerId = Number(params.userId);
  const session = useSession();

  if (!Number.isInteger(partnerId) || partnerId <= 0 || partnerId === session.userId) {
    return (
      <section className="thread">
        <div className="thread-center">
          <div className="card center">
            <h2>{partnerId === session.userId ? "That's you" : 'Conversation not found'}</h2>
            <p className="muted">Pick someone else to message.</p>
            <Link to="/" className="button">
              Back home
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return <DirectThread key={partnerId} partnerId={partnerId} />;
};

const DirectThread = ({ partnerId }: { partnerId: number }) => {
  const location = useLocation();
  const session = useSession();
  const { connection, status, invoke, onlineUsers, directs, setActiveThread } = useChat();
  const { openSidebar } = useShell();

  const fetchPage = useCallback(
    (page: number, pageSize: number) => getDirectMessages(partnerId, page, pageSize),
    [partnerId],
  );
  const thread = useMessageThread(`dm-${partnerId}`, fetchPage);
  const typing = useTypingUsers(`dm-${partnerId}`);

  useEffect(() => {
    setActiveThread({ kind: 'dm', id: partnerId });
    return () => setActiveThread(null);
  }, [partnerId, setActiveThread]);

  useHubEvent(connection, 'ReceiveDirectMessage', (message: Message, recipientId: number) => {
    const partner = message.senderId === session.userId ? recipientId : message.senderId;
    if (partner !== partnerId) return;
    thread.append(message);
    typing.remove(message.senderId);
  });

  useHubEvent(connection, 'UserTypingDirect', (userId: number, username: string) => {
    if (userId === partnerId) typing.add(userId, username);
  });

  // Pick up messages sent while the connection was down.
  useOnReconnected(status, () => {
    void thread.refresh();
  });

  const stateName = (location.state as { name?: unknown } | null)?.name;
  const partnerName =
    (typeof stateName === 'string' ? stateName : undefined) ??
    directs.find((d) => d.userId === partnerId)?.userName ??
    thread.messages.find((m) => m.senderId === partnerId)?.senderName ??
    `User ${partnerId}`;
  const online = onlineUsers.has(partnerId);

  const sendMessage = async (content: string) => {
    const message = await invoke<Message>('SendDirectMessage', partnerId, content);
    thread.append(message);
  };

  const notifyTyping = () => {
    invoke('TypingDirect', partnerId).catch(() => undefined);
  };

  return (
    <section className="thread">
      <header className="thread-header">
        <button type="button" className="icon-button menu-button" onClick={openSidebar} aria-label="Open menu">
          <MenuIcon />
        </button>
        <Avatar name={partnerName} seed={partnerId} online={online} />
        <div className="thread-title">
          <h1>{partnerName}</h1>
          <small>{online ? 'Online' : 'Offline'}</small>
        </div>
      </header>
      <div className="thread-body">
        <div className="thread-messages">
          <MessageList
            messages={thread.messages}
            myId={session.userId}
            hasMore={thread.hasMore}
            loading={thread.loading}
            loadingOlder={thread.loadingOlder}
            error={thread.error}
            olderError={thread.olderError}
            typingNames={typing.names}
            onLoadOlder={() => void thread.loadOlder()}
            emptyState={
              <>
                <Avatar name={partnerName} seed={partnerId} size="lg" />
                <h2>{partnerName}</h2>
                <p className="muted">This is the start of your conversation. Say hi!</p>
              </>
            }
          />
          {/* DirectView keys DirectThread by partner id, so the composer's draft resets per person. */}
          <Composer
            placeholder={`Message ${partnerName}`}
            disabled={status !== 'connected' || thread.error !== null}
            onSend={sendMessage}
            onTyping={notifyTyping}
          />
        </div>
      </div>
    </section>
  );
};

export default DirectView;
