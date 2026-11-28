import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getErrorMessage, getStatus } from '../../api/errors';
import { useInvite, useRoomActions } from '../../api/queries';
import type { RoomSummary } from '../../api/types';
import { pluralize } from '../../lib/format';
import { useShell } from '../../lib/shell';
import { HashIcon, LockIcon, MenuIcon } from '../ui/Icons';

type InviteState =
  | { kind: 'loading' }
  | { kind: 'ready'; room: RoomSummary }
  | { kind: 'notFound' }
  | { kind: 'error'; message: string };

const InvitePage = () => {
  const { code = '' } = useParams<{ code: string }>();
  const invite = useInvite(code);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const { joinInvite } = useRoomActions();
  const navigate = useNavigate();
  const { openSidebar } = useShell();

  const state: InviteState = invite.isPending
    ? { kind: 'loading' }
    : invite.isError
      ? getStatus(invite.error) === 404
        ? { kind: 'notFound' }
        : { kind: 'error', message: getErrorMessage(invite.error, 'Could not load the invite.') }
      : { kind: 'ready', room: invite.data };

  const accept = async () => {
    setJoining(true);
    setJoinError(null);
    try {
      const room = await joinInvite(code);
      navigate(`/rooms/${room.id}`, { replace: true });
    } catch (err) {
      setJoinError(getErrorMessage(err, 'Could not join the room.'));
      setJoining(false);
    }
  };

  return (
    <section className="thread">
      <header className="thread-header">
        <button type="button" className="icon-button menu-button" onClick={openSidebar} aria-label="Open menu">
          <MenuIcon />
        </button>
        <div className="thread-title">
          <h1>Invitation</h1>
        </div>
      </header>
      <div className="thread-center">
        {state.kind === 'loading' && <p className="muted">Loading invite…</p>}
        {state.kind === 'notFound' && (
          <div className="card center">
            <h2>This invite link is not valid</h2>
            <p className="muted">Ask the person who shared it for a new link.</p>
            <Link to="/" className="button">
              Back home
            </Link>
          </div>
        )}
        {state.kind === 'error' && (
          <div className="card center">
            <h2>Something went wrong</h2>
            <p className="muted">{state.message}</p>
          </div>
        )}
        {state.kind === 'ready' && (
          <div className="card center join-card">
            <span className="join-icon">
              {state.room.isPrivate ? <LockIcon width={24} height={24} /> : <HashIcon width={24} height={24} />}
            </span>
            <p className="muted">You've been invited to join</p>
            <h2>{state.room.name}</h2>
            <p className="muted">
              {state.room.isPrivate ? 'Private room' : 'Public room'} · {pluralize(state.room.memberCount, 'member')}
            </p>
            {joinError && (
              <p className="alert alert-error" role="alert">
                {joinError}
              </p>
            )}
            {state.room.isMember ? (
              <Link to={`/rooms/${state.room.id}`} className="button button-primary">
                You're already a member, open room
              </Link>
            ) : (
              <button type="button" className="button button-primary" onClick={accept} disabled={joining}>
                {joining ? 'Joining…' : 'Accept invite'}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default InvitePage;
