import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn, focusRing } from '@/lib/cn';

export function BrandLink({ to, className }: { to: string; className?: string }) {
  const { t } = useTranslation();

  return (
    <Link
      to={to}
      className={cn('rounded-sm font-display text-[1.625rem] font-black tracking-tight', focusRing, className)}
    >
      {t('common.appName')}
    </Link>
  );
}
