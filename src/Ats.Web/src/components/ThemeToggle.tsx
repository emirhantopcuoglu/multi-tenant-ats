import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/app/theme/theme-context';
import { IconButton } from '@/components/ui';

export function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <IconButton
      aria-label={t(isDark ? 'common.switchToLight' : 'common.switchToDark')}
      icon={isDark ? <Sun size={20} /> : <Moon size={20} />}
      onClick={toggleTheme}
    />
  );
}
