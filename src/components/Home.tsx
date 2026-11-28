import { useState } from 'react';
import { useRooms } from '../api/queries';
import { useSession } from '../contexts/auth';
import { useChat } from '../contexts/chat';
import { useShell } from '../lib/shell';
import { CompassIcon, MenuIcon, MessageIcon, PlusIcon } from './ui/Icons';
import BrowseRoomsModal from './Sidebar/BrowseRoomsModal';
import CreateRoomModal from './Sidebar/CreateRoomModal';
import NewMessageModal from './Sidebar/NewMessageModal';

const Home = () => {
  const session = useSession();
  const { onlineUsers } = useChat();
  const { rooms } = useRooms();
  const { openSidebar } = useShell();
  const [modal, setModal] = useState<'create' | 'browse' | 'dm' | null>(null);
  const joined = rooms.filter((r) => r.isMember).length;
  const othersOnline = [...onlineUsers].filter((id) => id !== session.userId).length;

  return (
    <section className="thread">
      <header className="thread-header">
        <button type="button" className="icon-button menu-button" onClick={openSidebar} aria-label="Open menu">
          <MenuIcon />
        </button>
        <div className="thread-title">
          <h1>Home</h1>
        </div>
      </header>
      <div className="thread-center">
        <div className="home">
          <h2>Hi {session.username} 👋</h2>
          <p className="muted">
            You're in {joined} {joined === 1 ? 'room' : 'rooms'}. {othersOnline}{' '}
            {othersOnline === 1 ? 'other person is' : 'other people are'} online right now.
          </p>
          <div className="home-actions">
            <button type="button" className="home-action" onClick={() => setModal('create')}>
              <PlusIcon width={22} height={22} />
              <strong>Create a room</strong>
              <small>Public, or private with a password and invite link.</small>
            </button>
            <button type="button" className="home-action" onClick={() => setModal('browse')}>
              <CompassIcon width={22} height={22} />
              <strong>Browse rooms</strong>
              <small>Find public rooms and join in one click.</small>
            </button>
            <button type="button" className="home-action" onClick={() => setModal('dm')}>
              <MessageIcon width={22} height={22} />
              <strong>Message someone</strong>
              <small>Start a one-to-one conversation.</small>
            </button>
          </div>
        </div>
      </div>
      {modal === 'create' && <CreateRoomModal onClose={() => setModal(null)} />}
      {modal === 'browse' && <BrowseRoomsModal onClose={() => setModal(null)} />}
      {modal === 'dm' && <NewMessageModal onClose={() => setModal(null)} />}
    </section>
  );
};

export default Home;
