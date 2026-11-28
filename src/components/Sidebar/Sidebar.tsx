import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useDirects, useRooms } from '../../api/queries';
import { useAuth, useSession } from '../../contexts/auth';
import { ConnectionStatus, useChat } from '../../contexts/chat';
import { formatShort } from '../../lib/format';
import { Avatar } from '../ui/Avatar';
import { CloseIcon, CompassIcon, HashIcon, LockIcon, LogOutIcon, MessageIcon, PlusIcon } from '../ui/Icons';
import BrowseRoomsModal from './BrowseRoomsModal';
import CreateRoomModal from './CreateRoomModal';
import NewMessageModal from './NewMessageModal';

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  connecting: 'Connecting…',
  connected: 'Online',
  reconnecting: 'Reconnecting…',
  disconnected: 'Offline',
};

type ModalKind = 'create' | 'browse' | 'dm' | null;

const Badge = ({ count }: { count: number | undefined }) =>
  count ? (
    <span className="badge" aria-label={`${count} unread`}>
      {count > 99 ? '99+' : count}
    </span>
  ) : null;

const Sidebar = ({ onClose }: { onClose: () => void }) => {
  const session = useSession();
  const { signOut } = useAuth();
  const { status, retry, onlineUsers, unreadRooms, unreadDirects } = useChat();
  const { rooms, roomsLoaded } = useRooms();
  const directs = useDirects();
  const [modal, setModal] = useState<ModalKind>(null);
  const myRooms = rooms.filter((room) => room.isMember);

  return (
    <aside className="sidebar" aria-label="Rooms and conversations">
      <div className="sidebar-header">
        <Avatar name={session.username} seed={session.userId} online={status === 'connected'} />
        <div className="sidebar-user">
          <strong>{session.username}</strong>
          <span className={`status status-${status}`}>
            {STATUS_LABEL[status]}
            {status === 'disconnected' && (
              <button type="button" className="link-button" onClick={retry}>
                Retry
              </button>
            )}
          </span>
        </div>
        <button type="button" className="icon-button" onClick={() => void signOut()} aria-label="Log out" title="Log out">
          <LogOutIcon />
        </button>
        <button type="button" className="icon-button sidebar-close" onClick={onClose} aria-label="Close menu">
          <CloseIcon />
        </button>
      </div>

      <nav className="sidebar-scroll">
        <section className="sidebar-section">
          <header>
            <h2>Rooms</h2>
            <div className="section-actions">
              <button
                type="button"
                className="icon-button small"
                onClick={() => setModal('browse')}
                aria-label="Browse rooms"
                title="Browse rooms"
              >
                <CompassIcon />
              </button>
              <button
                type="button"
                className="icon-button small"
                onClick={() => setModal('create')}
                aria-label="Create room"
                title="Create room"
              >
                <PlusIcon />
              </button>
            </div>
          </header>
          {!roomsLoaded ? (
            <p className="sidebar-note">Loading…</p>
          ) : myRooms.length === 0 ? (
            <div className="sidebar-note">
              <p>You haven't joined any rooms yet.</p>
              <button type="button" className="link-button" onClick={() => setModal('browse')}>
                Browse rooms
              </button>{' '}
              or{' '}
              <button type="button" className="link-button" onClick={() => setModal('create')}>
                create one
              </button>
            </div>
          ) : (
            <ul>
              {myRooms.map((room) => (
                <li key={room.id}>
                  <NavLink
                    to={`/rooms/${room.id}`}
                    className={({ isActive }) =>
                      `nav-item ${isActive ? 'is-active' : ''} ${unreadRooms[room.id] ? 'is-unread' : ''}`
                    }
                  >
                    <span className="nav-icon">{room.isPrivate ? <LockIcon /> : <HashIcon />}</span>
                    <span className="nav-label">{room.name}</span>
                    <Badge count={unreadRooms[room.id]} />
                  </NavLink>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="sidebar-cta" onClick={() => setModal('browse')}>
            <CompassIcon /> Browse rooms
          </button>
        </section>

        <section className="sidebar-section">
          <header>
            <h2>Direct messages</h2>
            <div className="section-actions">
              <button
                type="button"
                className="icon-button small"
                onClick={() => setModal('dm')}
                aria-label="New message"
                title="New message"
              >
                <PlusIcon />
              </button>
            </div>
          </header>
          {directs.length === 0 ? (
            <div className="sidebar-note">
              <p>No conversations yet.</p>
              <button type="button" className="link-button" onClick={() => setModal('dm')}>
                Message someone
              </button>
            </div>
          ) : (
            <ul>
              {directs.map((dm) => (
                <li key={dm.conversationId}>
                  <NavLink
                    to={`/dm/${dm.userId}`}
                    state={{ name: dm.userName }}
                    className={({ isActive }) =>
                      `nav-item nav-item-dm ${isActive ? 'is-active' : ''} ${unreadDirects[dm.userId] ? 'is-unread' : ''}`
                    }
                  >
                    <Avatar name={dm.userName} seed={dm.userId} size="sm" online={onlineUsers.has(dm.userId)} />
                    <span className="nav-text">
                      <span className="nav-label">{dm.userName}</span>
                      {dm.lastMessage && (
                        <small className="nav-preview">
                          {dm.lastMessage.senderId === session.userId ? 'You: ' : ''}
                          {dm.lastMessage.content}
                        </small>
                      )}
                    </span>
                    <span className="nav-meta">
                      {dm.lastMessage && <small>{formatShort(dm.lastMessage.createdOnUtc)}</small>}
                      <Badge count={unreadDirects[dm.userId]} />
                    </span>
                  </NavLink>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="sidebar-cta" onClick={() => setModal('dm')}>
            <MessageIcon /> New message
          </button>
        </section>
      </nav>

      {modal === 'create' && <CreateRoomModal onClose={() => setModal(null)} />}
      {modal === 'browse' && <BrowseRoomsModal onClose={() => setModal(null)} />}
      {modal === 'dm' && <NewMessageModal onClose={() => setModal(null)} />}
    </aside>
  );
};

export default Sidebar;
