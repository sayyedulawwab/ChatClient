import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../../api/errors';
import { useRoomActions, useRooms } from '../../api/queries';
import type { RoomSummary } from '../../api/types';
import { pluralize } from '../../lib/format';
import { HashIcon, LockIcon, SearchIcon } from '../ui/Icons';
import { Modal } from '../ui/Modal';

const BrowseRoomsModal = ({ onClose }: { onClose: () => void }) => {
  const { rooms, roomsLoaded, refetchRooms } = useRooms();
  const { join } = useRoomActions();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('');
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [passwordFor, setPasswordFor] = useState<RoomSummary | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Rooms may have been created or joined by others since the list was loaded.
  useEffect(() => {
    void refetchRooms();
  }, [refetchRooms]);

  const available = rooms
    .filter((room) => !room.isMember)
    .filter((room) => room.name.toLowerCase().includes(filter.trim().toLowerCase()));

  const doJoin = async (room: RoomSummary, roomPassword?: string) => {
    setError(null);
    setJoiningId(room.id);
    try {
      await join({ roomId: room.id, password: roomPassword ?? null });
      onClose();
      navigate(`/rooms/${room.id}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not join the room.'));
    } finally {
      setJoiningId(null);
    }
  };

  const handleClick = (room: RoomSummary) => {
    if (room.isPrivate) {
      setPasswordFor(room);
      setPassword('');
      setError(null);
    } else {
      void doJoin(room);
    }
  };

  const submitPassword = (event: FormEvent) => {
    event.preventDefault();
    if (passwordFor) void doJoin(passwordFor, password);
  };

  return (
    <Modal title={passwordFor ? `Join ${passwordFor.name}` : 'Browse rooms'} onClose={onClose}>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      {passwordFor ? (
        <form className="form" onSubmit={submitPassword}>
          <p className="muted">This room is private. Enter its password to join.</p>
          <label className="field">
            <span>Room password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <div className="form-actions">
            <button type="button" className="button" onClick={() => setPasswordFor(null)}>
              Back
            </button>
            <button type="submit" className="button button-primary" disabled={joiningId !== null || !password}>
              {joiningId !== null ? 'Joining…' : 'Join room'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <label className="search-field">
            <SearchIcon />
            <input
              placeholder="Filter rooms"
              aria-label="Filter rooms"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          {!roomsLoaded ? (
            <p className="muted center">Loading rooms…</p>
          ) : available.length === 0 ? (
            <p className="empty-note">
              {filter ? 'No rooms match that name.' : "You're in every public room. Create a new one!"}
            </p>
          ) : (
            <ul className="pick-list">
              {available.map((room) => (
                <li key={room.id}>
                  <span className="pick-icon">{room.isPrivate ? <LockIcon /> : <HashIcon />}</span>
                  <span className="pick-text">
                    <strong>{room.name}</strong>
                    <small>{pluralize(room.memberCount, 'member')}</small>
                  </span>
                  <button
                    type="button"
                    className="button button-small button-primary"
                    onClick={() => handleClick(room)}
                    disabled={joiningId !== null}
                  >
                    {joiningId === room.id ? 'Joining…' : 'Join'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Modal>
  );
};

export default BrowseRoomsModal;
