import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../../api/errors';
import { SendIcon } from '../ui/Icons';

const MAX_LENGTH = 4000;
const TYPING_THROTTLE_MS = 2000;

interface ComposerProps {
  placeholder: string;
  disabled?: boolean;
  onSend: (content: string) => Promise<void>;
  onTyping: () => void;
}

const Composer = ({ placeholder, disabled, onSend, onTyping }: ComposerProps) => {
  const [value, setValue] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastTypingRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Grow with the content, up to a limit set in CSS.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  const trimmed = value.trim();

  const send = async () => {
    if (!trimmed || sending || disabled) return;
    setSending(true);
    setError(null);
    try {
      await onSend(trimmed);
      setValue('');
      lastTypingRef.current = 0;
    } catch (err) {
      setError(getErrorMessage(err, 'Message not sent.'));
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  };

  const handleChange = (next: string) => {
    setValue(next);
    const now = Date.now();
    if (next.trim() && now - lastTypingRef.current > TYPING_THROTTLE_MS) {
      lastTypingRef.current = now;
      onTyping();
    }
  };

  return (
    <form className="composer" onSubmit={handleSubmit}>
      {error && (
        <p className="composer-error" role="alert">
          {error}
        </p>
      )}
      <div className="composer-box">
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          maxLength={MAX_LENGTH}
          placeholder={placeholder}
          aria-label={placeholder}
          disabled={disabled}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          type="submit"
          className="button button-primary composer-send"
          disabled={!trimmed || sending || disabled}
          aria-label="Send message"
        >
          <SendIcon />
        </button>
      </div>
      <small className="composer-hint">
        <kbd>Enter</kbd> to send, <kbd>Shift</kbd>+<kbd>Enter</kbd> for a new line
        {value.length > MAX_LENGTH - 200 && ` · ${MAX_LENGTH - value.length} characters left`}
      </small>
    </form>
  );
};

export default Composer;
