import { useNavigate } from 'react-router-dom';
import type { Member } from '../../api/types';
import { useSession } from '../../contexts/auth';
import { useChat } from '../../contexts/chat';
import { Avatar } from '../ui/Avatar';
import { CloseIcon } from '../ui/Icons';

const MembersPanel = ({ members, onClose }: { members: Member[]; onClose: () => void }) => {
  const session = useSession();
  const { onlineUsers } = useChat();
  const navigate = useNavigate();

  const sorted = [...members].sort((a, b) => {
    const onlineDiff = Number(onlineUsers.has(b.userId)) - Number(onlineUsers.has(a.userId));
    if (onlineDiff !== 0) return onlineDiff;
    if (a.role !== b.role) return a.role === 'Admin' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  const onlineCount = members.filter((m) => onlineUsers.has(m.userId)).length;

  return (
    <aside className="members-panel" aria-label="Members">
      <header>
        <h2>
          Members <small className="muted">{onlineCount} online</small>
        </h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Hide members">
          <CloseIcon />
        </button>
      </header>
      <ul>
        {sorted.map((member) => {
          const me = member.userId === session.userId;
          const online = onlineUsers.has(member.userId);
          const content = (
            <>
              <Avatar name={member.name} seed={member.userId} size="sm" online={online} />
              <span className="pick-text">
                <strong>
                  {member.name}
                  {me && <span className="muted"> (you)</span>}
                </strong>
                <small>{online ? 'Online' : 'Offline'}</small>
              </span>
              {member.role === 'Admin' && <span className="role-tag">Admin</span>}
            </>
          );
          return (
            <li key={member.userId}>
              {me ? (
                <div className="member-row">{content}</div>
              ) : (
                <button
                  type="button"
                  className="member-row"
                  onClick={() => navigate(`/dm/${member.userId}`, { state: { name: member.name } })}
                  title={`Message ${member.name}`}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
};

export default MembersPanel;
