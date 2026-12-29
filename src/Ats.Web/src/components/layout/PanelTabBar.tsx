import { useState } from 'react';
import { Menu } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { Modal } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';
import { navItemsFor } from './navItems';
import { TabBar, TabBarButton } from './TabBar';

/* More than this doesn't fit next to the menu button on a 360px screen. */
const VISIBLE_ITEM_COUNT = 4;

export function PanelTabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { role } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const items = navItemsFor(role);
  const menuItems = items.slice(VISIBLE_ITEM_COUNT);

  return (
    <>
      <TabBar
        items={items.slice(0, VISIBLE_ITEM_COUNT).map(({ path, labelKey, Icon }) => ({ to: path, label: t(labelKey), Icon }))}
      >
        <TabBarButton
          label={t('nav.menu')}
          Icon={Menu}
          isActive={menuItems.some(({ path }) => pathname.startsWith(path))}
          onClick={() => setIsMenuOpen(true)}
        />
      </TabBar>

      <Modal open={isMenuOpen} onOpenChange={setIsMenuOpen} title={t('nav.menu')}>
        <ul className="divide-y divide-border">
          {menuItems.map(({ path, labelKey, Icon }) => (
            <li key={path}>
              <NavLink
                to={path}
                onClick={() => setIsMenuOpen(false)}
                className={cn('flex items-center gap-3 rounded-sm py-3.5 font-bold text-text', focusRing)}
              >
                <Icon size={20} aria-hidden="true" />
                {t(labelKey)}
              </NavLink>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
