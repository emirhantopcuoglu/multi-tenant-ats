import { useId } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

const PATHS = {
  candidate: { login: '/candidate/login', register: '/candidate/register' },
  company: { login: '/login', register: '/register' },
} as const;

export type Audience = keyof typeof PATHS;

const AUDIENCES: Audience[] = ['candidate', 'company'];

/* Each side has its own address, so a link can open the right one. */
export function AudienceSwitch({ active, variant }: { active: Audience; variant: 'login' | 'register' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const name = useId();

  return (
    <div
      role="radiogroup"
      aria-label={t('authSwitch.label')}
      className="relative isolate grid grid-cols-2 rounded-lg bg-accent-subtle p-1 has-focus-visible:ring-2 has-focus-visible:ring-accent has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-bg"
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-y-1 left-1 -z-10 w-[calc(50%-0.25rem)] rounded-md bg-highlight transition-transform duration-200 motion-reduce:transition-none',
          active === 'company' && 'translate-x-full',
        )}
      />
      {AUDIENCES.map((audience) => (
        <label
          key={audience}
          className={cn(
            'cursor-pointer px-2 py-2.5 text-center font-bold transition-colors',
            audience === active ? 'text-highlight-fg' : 'text-text-muted hover:text-text',
          )}
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={audience === active}
            // The state holds the page to go back to after signing in.
            onChange={() => navigate(PATHS[audience][variant], { replace: true, state: location.state })}
          />
          {t(`authSwitch.${variant}.${audience}`)}
        </label>
      ))}
    </div>
  );
}
