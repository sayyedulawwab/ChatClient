import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../../api/errors';
import type { UserSummary } from '../../api/types';
import { searchUsers } from '../../api/users';
import { useChat } from '../../contexts/chat';
import { Avatar } from '../ui/Avatar';
import { SearchIcon } from '../ui/Icons';
import { Modal } from '../ui/Modal';

const NewMessageModal = ({ onClose }: { onClose: () => void }) => {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { onlineUsers } = useChat();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timeout = window.setTimeout(() => {
      searchUsers(search)
        .then((result) => {
          if (cancelled) return;
          setUsers(result);
          setError(null);
        })
        .catch((err: unknown) => !cancelled && setError(getErrorMessage(err, 'Could not search users.')))
        .finally(() => !cancelled && setLoading(false));
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [search]);

  const open = (user: UserSummary) => {
    onClose();
    navigate(`/dm/${user.id}`, { state: { name: user.name } });
  };

  return (
    <Modal title="New message" onClose={onClose}>
      <label className="search-field">
        <SearchIcon />
        <input
          placeholder="Search people by name or email"
          aria-label="Search people"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      {loading && users.length === 0 ? (
        <p className="muted center">Searching…</p>
      ) : users.length === 0 ? (
        <p className="empty-note">{search ? 'Nobody matches that search.' : 'No other users yet.'}</p>
      ) : (
        <ul className="pick-list">
          {users.map((user) => (
            <li key={user.id}>
              <button type="button" className="pick-row" onClick={() => open(user)}>
                <Avatar name={user.name} seed={user.id} size="sm" online={onlineUsers.has(user.id)} />
                <span className="pick-text">
                  <strong>{user.name}</strong>
                  <small>{onlineUsers.has(user.id) ? 'Online' : 'Offline'}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
};

export default NewMessageModal;
