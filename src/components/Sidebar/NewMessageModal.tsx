import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../../api/errors';
import { useUserSearch } from '../../api/queries';
import type { UserSummary } from '../../api/types';
import { useChat } from '../../contexts/chat';
import { Avatar } from '../ui/Avatar';
import { SearchIcon } from '../ui/Icons';
import { Modal } from '../ui/Modal';

const NewMessageModal = ({ onClose }: { onClose: () => void }) => {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const { onlineUsers } = useChat();
  const navigate = useNavigate();

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const query = useUserSearch(debouncedSearch);
  const users = query.data ?? [];
  const loading = query.isPending;
  const error = query.isError ? getErrorMessage(query.error, 'Could not search users.') : null;

  const open = (user: UserSummary) => {
    onClose();
    navigate(`/dm/${user.id}`, { state: { name: user.name } });
  };

  return (
    <Modal title="New message" onClose={onClose}>
      <label className="search-field">
        <SearchIcon />
        <input
          placeholder="Search people by name"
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
