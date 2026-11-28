import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getErrorCode, getErrorMessage, getStatus } from '../../api/errors';
import { useRoom, useRoomActions, useRooms } from '../../api/queries';
import type { RoomDetails } from '../../api/types';
import { isGuid } from '../../lib/ids';
import { pluralize } from '../../lib/format';
import { useShell } from '../../lib/shell';
import { HashIcon, LockIcon, MenuIcon } from '../ui/Icons';
import RoomChat from './RoomChat';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; room: RoomDetails }
  | { kind: 'private' }
  | { kind: 'notFound' }
  | { kind: 'error'; message: string };

const RoomView = () => {
  const roomId = useParams<{ roomId: string }>().roomId?.toLowerCase(); // The API sends lower-case ids.
  const validId = isGuid(roomId) ? roomId : undefined;
  const query = useRoom(validId);
  const { openSidebar } = useShell();

  // The query is keyed by room id, so a slow response for another room can never land here.
  let state: LoadState;
  if (!validId) state = { kind: 'notFound' };
  else if (query.data) state = { kind: 'ready', room: query.data };
  else if (query.isError) {
    const status = getStatus(query.error);
    if (status === 404) state = { kind: 'notFound' };
    else if (status === 403) state = { kind: 'private' };
    else state = { kind: 'error', message: getErrorMessage(query.error, 'Could not load the room.') };
  } else state = { kind: 'loading' };

  if (state.kind === 'ready' && state.room.isMember) {
    return <RoomChat key={state.room.id} room={state.room} />;
  }

  return (
    <section className="thread">
      <header className="thread-header">
        <button type="button" className="icon-button menu-button" onClick={openSidebar} aria-label="Open menu">
          <MenuIcon />
        </button>
        <div className="thread-title">
          <h1>{state.kind === 'ready' ? state.room.name : 'Room'}</h1>
        </div>
      </header>
      <div className="thread-center">
        {state.kind === 'loading' && <p className="muted">Loading room…</p>}
        {state.kind === 'notFound' && (
          <div className="card center">
            <h2>Room not found</h2>
            <p className="muted">It may have been deleted, or the link is wrong.</p>
            <Link to="/" className="button">
              Back home
            </Link>
          </div>
        )}
        {state.kind === 'error' && (
          <div className="card center">
            <h2>Something went wrong</h2>
            <p className="muted">{state.message}</p>
            <button type="button" className="button" onClick={() => void query.refetch()}>
              Try again
            </button>
          </div>
        )}
        {state.kind === 'private' && validId && <JoinCard roomId={validId} isPrivate />}
        {state.kind === 'ready' && (
          <JoinCard
            roomId={state.room.id}
            isPrivate={state.room.isPrivate}
            name={state.room.name}
            memberCount={state.room.members.length}
          />
        )}
      </div>
    </section>
  );
};

interface JoinCardProps {
  roomId: string;
  isPrivate: boolean;
  name?: string;
  memberCount?: number;
}

const JoinCard = ({ roomId, isPrivate, name, memberCount }: JoinCardProps) => {
  const { join } = useRoomActions();
  const { rooms } = useRooms();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const summary = rooms.find((r) => r.id === roomId);
  const count = memberCount || summary?.memberCount;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setJoining(true);
    setError(null);
    try {
      // Joining refreshes the cached room, which swaps this card for the chat.
      await join({ roomId, password: isPrivate ? password : null });
    } catch (err) {
      setError(
        getErrorCode(err) === 'Room.InvalidPassword'
          ? 'That password is not right.'
          : getErrorMessage(err, 'Could not join the room.'),
      );
    } finally {
      setJoining(false);
    }
  };

  return (
    <form className="card center join-card" onSubmit={handleSubmit}>
      <span className="join-icon">{isPrivate ? <LockIcon width={24} height={24} /> : <HashIcon width={24} height={24} />}</span>
      <h2>{name ?? summary?.name ?? (isPrivate ? 'Private room' : 'Room')}</h2>
      <p className="muted">
        {isPrivate ? 'This room is private. Enter its password, or ask a member for an invite link.' : "You're not a member of this room yet."}
        {count ? ` ${pluralize(count, 'member')}.` : ''}
      </p>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      {isPrivate && (
        <label className="field">
          <span>Room password</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
      )}
      <div className="form-actions center">
        <button type="button" className="button" onClick={() => navigate('/')}>
          Not now
        </button>
        <button type="submit" className="button button-primary" disabled={joining || (isPrivate && !password)}>
          {joining ? 'Joining…' : 'Join room'}
        </button>
      </div>
    </form>
  );
};

export default RoomView;
