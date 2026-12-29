import type { ReactNode } from 'react';
import type { Audience } from '../audience';
import { AuthLayout } from './AuthLayout';

interface AuthMessageProps {
  audience: Audience;
  slogan: string;
  title: string;
  text?: string;
  /* How the last action went. */
  notice?: ReactNode;
  /* The buttons. */
  children?: ReactNode;
}

/* A page without a form: what happened, and what can be done about it. */
export function AuthMessage({ audience, slogan, title, text, notice, children }: AuthMessageProps) {
  return (
    <AuthLayout audience={audience} pitch={{ slogan }} title={title} subtitle={text}>
      {notice}
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </AuthLayout>
  );
}
