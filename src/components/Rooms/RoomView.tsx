import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getApiError, getErrorMessage, getStatus } from '../../api/errors';
import { getRoom } from '../../api/rooms';
import type { RoomDetails } from '../../api/types';
import { useChat } from '../../contexts/chat';
import { useRoomActions } from '../../contexts/useRoomActions';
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
  const params = useParams<{ roomId: string }>();
  const roomId = Number(params.roomId);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const { openSidebar } = useShell();

  // Only the latest load may set state, so a slow response for another room is dropped.
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    if (!Number.isInteger(roomId) || roomId <= 0) {
      setState({ kind: 'notFound' });
      return;
    }
    try {
      const room = await getRoom(roomId);
      if (request !== requestRef.current || room.id !== roomId) return;
      setState({ kind: 'ready', room });
    } catch (err) {
      if (request !== requestRef.current) return;
      const status = getStatus(err);
      if (status === 404) setState({ kind: 'notFound' });
      else if (status === 403) setState({ kind: 'private' });
      else setState({ kind: 'error', message: getErrorMessage(err, 'Could not load the room.') });
    }
  }, [roomId]);

  useEffect(() => {
    setState({ kind: 'loading' });
    // Loading the next room bumps the request counter, which drops any response still in flight for this one.
    void load();
  }, [load]);

  if (state.kind === 'ready' && state.room.isMember) {
    return <RoomChat key={state.room.id} room={state.room} onRoomChanged={load} />;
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
            <button type="button" className="button" onClick={() => void load()}>
              Try again
            </button>
          </div>
        )}
        {state.kind === 'private' && <JoinCard roomId={roomId} isPrivate onJoined={load} />}
        {state.kind === 'ready' && (
          <JoinCard
            roomId={roomId}
            isPrivate={state.room.isPrivate}
            name={state.room.name}
            memberCount={state.room.members.length}
            onJoined={load}
          />
        )}
      </div>
    </section>
  );
};

interface JoinCardProps {
  roomId: number;
  isPrivate: boolean;
  name?: string;
  memberCount?: number;
  onJoined: () => Promise<void>;
}

const JoinCard = ({ roomId, isPrivate, name, memberCount, onJoined }: JoinCardProps) => {
  const { join } = useRoomActions();
  const { rooms } = useChat();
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
      await join(roomId, isPrivate ? password : null);
      await onJoined();
    } catch (err) {
      const apiError = getApiError(err);
      setError(
        apiError?.name === 'Room.InvalidPassword'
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
