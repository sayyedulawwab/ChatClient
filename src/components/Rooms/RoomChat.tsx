import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../../api/errors';
import { getRoomMessages } from '../../api/rooms';
import type { Member, Message, RoomDetails } from '../../api/types';
import { useSession } from '../../contexts/auth';
import { useChat, useHubEvent } from '../../contexts/chat';
import { useRoomActions } from '../../contexts/useRoomActions';
import { pluralize } from '../../lib/format';
import { useShell } from '../../lib/shell';
import Composer from '../Chat/Composer';
import MessageList from '../Chat/MessageList';
import { useMessageThread } from '../Chat/useMessageThread';
import { useOnReconnected } from '../Chat/useOnReconnected';
import { useTypingUsers } from '../Chat/useTypingUsers';
import { HashIcon, LinkIcon, LockIcon, MenuIcon, UsersIcon } from '../ui/Icons';
import { Modal } from '../ui/Modal';
import MembersPanel from './MembersPanel';

interface RoomChatProps {
  room: RoomDetails;
  onRoomChanged: () => Promise<void>;
}

const RoomChat = ({ room, onRoomChanged }: RoomChatProps) => {
  const session = useSession();
  const { connection, status, invoke, setActiveThread } = useChat();
  const { leave } = useRoomActions();
  const { openSidebar } = useShell();
  const navigate = useNavigate();
  const [members, setMembers] = useState<Member[]>(room.members);
  const [membersOpen, setMembersOpen] = useState(() => window.matchMedia('(min-width: 1100px)').matches);
  const [copied, setCopied] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const fetchPage = useCallback(
    (page: number, pageSize: number) => getRoomMessages(room.id, page, pageSize),
    [room.id],
  );
  const thread = useMessageThread(`room-${room.id}`, fetchPage);
  const typing = useTypingUsers(`room-${room.id}`);

  useEffect(() => setMembers(room.members), [room.members]);

  useEffect(() => {
    setActiveThread({ kind: 'room', id: room.id });
    return () => setActiveThread(null);
  }, [room.id, setActiveThread]);

  useHubEvent(connection, 'ReceiveMessage', (message: Message) => {
    if (message.roomId !== room.id) return;
    thread.append(message);
    typing.remove(message.senderId);
  });

  useHubEvent(connection, 'UserTyping', (roomId: number, userId: number, username: string) => {
    if (roomId === room.id && userId !== session.userId) typing.add(userId, username);
  });

  useHubEvent(connection, 'UserJoinedRoom', (roomId: number, member: Member) => {
    if (roomId !== room.id) return;
    setMembers((current) => (current.some((m) => m.userId === member.userId) ? current : [...current, member]));
  });

  useHubEvent(connection, 'UserLeftRoom', (roomId: number, userId: number) => {
    if (roomId !== room.id) return;
    if (userId === session.userId) {
      navigate('/', { replace: true });
      return;
    }
    setMembers((current) => current.filter((m) => m.userId !== userId));
  });

  // Members and messages may have changed while the connection was down.
  useOnReconnected(status, () => {
    void onRoomChanged();
    void thread.refresh();
  });

  const sendMessage = async (content: string) => {
    const message = await invoke<Message>('SendRoomMessage', room.id, content);
    thread.append(message);
  };

  const notifyTyping = () => {
    invoke('Typing', room.id).catch(() => undefined);
  };

  const copyInvite = async () => {
    if (!room.inviteCode) return;
    const link = `${window.location.origin}/invite/${room.inviteCode}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      window.prompt('Copy this invite link', link);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const doLeave = async () => {
    setLeaving(true);
    setLeaveError(null);
    try {
      await leave(room.id);
      navigate('/', { replace: true });
    } catch (err) {
      setLeaveError(getErrorMessage(err, 'Could not leave the room.'));
      setLeaving(false);
    }
  };

  return (
    <section className={`thread ${membersOpen ? 'has-panel' : ''}`}>
      <header className="thread-header">
        <button type="button" className="icon-button menu-button" onClick={openSidebar} aria-label="Open menu">
          <MenuIcon />
        </button>
        <div className="thread-title">
          <h1>
            <span className="thread-title-icon">{room.isPrivate ? <LockIcon /> : <HashIcon />}</span>
            {room.name}
          </h1>
          <small>
            {room.isPrivate ? 'Private' : 'Public'} · {pluralize(members.length, 'member')}
          </small>
        </div>
        <div className="thread-actions">
          {room.inviteCode && (
            <button type="button" className="button button-small" onClick={copyInvite} title="Copy invite link">
              <LinkIcon />
              <span className="hide-sm">{copied ? 'Copied!' : 'Invite link'}</span>
            </button>
          )}
          <button
            type="button"
            className={`icon-button ${membersOpen ? 'is-active' : ''}`}
            onClick={() => setMembersOpen((open) => !open)}
            aria-label={membersOpen ? 'Hide members' : 'Show members'}
            aria-pressed={membersOpen}
            title="Members"
          >
            <UsersIcon />
          </button>
          <button type="button" className="button button-small button-ghost-danger" onClick={() => setConfirmLeave(true)}>
            Leave
          </button>
        </div>
      </header>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Invite link copied' : ''}
      </span>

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
                <h2>Welcome to {room.name}</h2>
                <p className="muted">
                  No messages yet. Say hello
                  {room.inviteCode ? ', or share the invite link to bring people in.' : '.'}
                </p>
              </>
            }
          />
          {/* RoomView keys RoomChat by room id, so the composer's draft resets per room. */}
          <Composer
            placeholder={`Message ${room.isPrivate ? '' : '#'}${room.name}`}
            disabled={status !== 'connected'}
            onSend={sendMessage}
            onTyping={notifyTyping}
          />
        </div>
        {membersOpen && <MembersPanel members={members} onClose={() => setMembersOpen(false)} />}
      </div>

      {confirmLeave && (
        <Modal title={`Leave ${room.name}?`} onClose={() => setConfirmLeave(false)}>
          <p className="muted">
            {room.isPrivate
              ? "You'll need the password or an invite link to come back."
              : 'You can join again from Browse rooms.'}
          </p>
          {leaveError && (
            <p className="alert alert-error" role="alert">
              {leaveError}
            </p>
          )}
          <div className="form-actions">
            <button type="button" className="button" onClick={() => setConfirmLeave(false)}>
              Stay
            </button>
            <button type="button" className="button button-danger" onClick={doLeave} disabled={leaving}>
              {leaving ? 'Leaving…' : 'Leave room'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
};

export default RoomChat;
