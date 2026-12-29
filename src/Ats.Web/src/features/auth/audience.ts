import type { To } from 'react-router-dom';

export type Audience = 'candidate' | 'company';

export const AUTH_PATHS = {
  candidate: {
    login: '/candidate/login',
    register: '/candidate/register',
    forgotPassword: '/candidate/forgot-password',
  },
  company: { login: '/login', register: '/register', forgotPassword: '/forgot-password' },
} as const satisfies Record<Audience, unknown>;

/* The page that sent the visitor to sign in, kept in the router state; the home page without one. */
export function returnTarget(locationState: unknown): To {
  return (locationState as { from?: To } | null)?.from ?? '/';
}
