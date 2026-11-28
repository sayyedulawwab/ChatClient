import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getErrorMessage, getFieldErrors } from '../../api/errors';
import { useRoomActions } from '../../api/queries';
import { Modal } from '../ui/Modal';

const CreateRoomModal = ({ onClose }: { onClose: () => void }) => {
  const [name, setName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const { create } = useRoomActions();
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    if (!name.trim()) {
      setFieldErrors({ name: 'Give the room a name.' });
      return;
    }
    if (isPrivate && !password.trim()) {
      setFieldErrors({ password: 'A private room needs a password.' });
      return;
    }
    setSubmitting(true);
    try {
      const room = await create({ name: name.trim(), password: isPrivate ? password : null });
      onClose();
      navigate(`/rooms/${room.id}`);
    } catch (err) {
      const fields = getFieldErrors(err);
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) setError(getErrorMessage(err, 'Could not create the room.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Create a room" onClose={onClose}>
      <form className="form" onSubmit={handleSubmit} noValidate>
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <label className="field">
          <span>Room name</span>
          <input
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. design-team"
            aria-invalid={!!fieldErrors.name}
          />
          {fieldErrors.name && <small className="field-error">{fieldErrors.name}</small>}
        </label>
        <fieldset className="segmented" aria-label="Visibility">
          <label className={!isPrivate ? 'is-selected' : ''}>
            <input type="radio" name="visibility" checked={!isPrivate} onChange={() => setIsPrivate(false)} />
            <strong>Public</strong>
            <small>Anyone can find and join it.</small>
          </label>
          <label className={isPrivate ? 'is-selected' : ''}>
            <input type="radio" name="visibility" checked={isPrivate} onChange={() => setIsPrivate(true)} />
            <strong>Private</strong>
            <small>Join with the password or an invite link.</small>
          </label>
        </fieldset>
        {isPrivate && (
          <label className="field">
            <span>Room password</span>
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!fieldErrors.password}
            />
            {fieldErrors.password && <small className="field-error">{fieldErrors.password}</small>}
          </label>
        )}
        <div className="form-actions">
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create room'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default CreateRoomModal;
