import type { ReactNode } from 'react';
import { MessageIcon } from '../ui/Icons';

export const AuthLayout = ({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) => (
  <main className="auth-page">
    <div className="auth-card">
      <div className="auth-brand">
        <span className="brand-mark">
          <MessageIcon width={20} height={20} />
        </span>
        <span>ChatService</span>
      </div>
      <h1>{title}</h1>
      <p className="muted">{subtitle}</p>
      {children}
    </div>
  </main>
);
