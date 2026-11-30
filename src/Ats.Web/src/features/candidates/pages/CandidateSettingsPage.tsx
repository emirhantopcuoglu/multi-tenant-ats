import type { ReactNode } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SidebarNavItem } from '@/components/ui';
import { PublicLayout } from '@/features/public/components/PublicLayout';

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const SETTINGS_NAV_ITEMS = [
  {
    path: '/candidate/settings/profile',
    labelKey: 'candidateSettings.nav.profile' as const,
    icon: (
      <Glyph>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
      </Glyph>
    ),
  },
  {
    path: '/candidate/settings/security',
    labelKey: 'candidateSettings.nav.security' as const,
    icon: (
      <Glyph>
        <rect x="4" y="11" width="16" height="9" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </Glyph>
    ),
  },
  {
    path: '/candidate/settings/account',
    labelKey: 'candidateSettings.nav.account' as const,
    icon: (
      <Glyph>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16h.01" />
      </Glyph>
    ),
  },
];

/* Wide, so the settings rail and the forms fit side by side. Each tab is a real route, so it can be
   bookmarked. */
export function CandidateSettingsPage() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <PublicLayout wide>
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t('candidateSettings.title')}</h1>
        <p className="text-sm text-text-muted">{t('candidateSettings.subtitle')}</p>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        <nav className="flex gap-1 overflow-x-auto lg:w-56 lg:shrink-0 lg:flex-col lg:overflow-visible">
          {SETTINGS_NAV_ITEMS.map((item) => (
            <SidebarNavItem
              key={item.path}
              icon={item.icon}
              label={t(item.labelKey)}
              active={pathname.startsWith(item.path)}
              onClick={() => navigate(item.path)}
            />
          ))}
        </nav>

        <div className="min-w-0 flex-1">
          <Outlet />
        </div>
      </div>
    </PublicLayout>
  );
}
