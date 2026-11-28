import { avatarHue, initials } from '../../lib/format';

interface AvatarProps {
  name: string;
  seed?: string | number;
  size?: 'sm' | 'md' | 'lg';
  online?: boolean;
}

export const Avatar = ({ name, seed, size = 'md', online }: AvatarProps) => (
  <span
    className={`avatar avatar-${size}`}
    style={{ ['--avatar-hue' as string]: avatarHue(seed ?? name) }}
    aria-hidden="true"
  >
    {initials(name)}
    {online !== undefined && <span className={`presence-dot ${online ? 'is-online' : ''}`} />}
  </span>
);

export const OnlineDot = ({ online, label }: { online: boolean; label?: string }) => (
  <span
    className={`presence-dot inline ${online ? 'is-online' : ''}`}
    role="img"
    aria-label={label ?? (online ? 'Online' : 'Offline')}
  />
);
