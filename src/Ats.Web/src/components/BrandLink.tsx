import { Link } from 'react-router-dom';
import { cn, focusRing } from '@/lib/cn';
import { BrandLogo } from './BrandLogo';

export function BrandLink({ to, isStacked, className }: { to: string; isStacked?: boolean; className?: string }) {
  return (
    <Link to={to} className={cn('inline-flex shrink-0 rounded-sm', focusRing, className)}>
      <BrandLogo isStacked={isStacked} />
    </Link>
  );
}
