import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/* Empty values read "Not added" instead of leaving a gap. */
export function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  const { t } = useTranslation();
  const isEmpty = children === null || children === undefined || children === false || children === '';

  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs font-medium text-text-muted">{label}</dt>
      <dd className={isEmpty ? 'text-sm text-text-muted' : 'text-sm text-text'}>
        {isEmpty ? t('candidateProfile.notProvided') : children}
      </dd>
    </div>
  );
}
