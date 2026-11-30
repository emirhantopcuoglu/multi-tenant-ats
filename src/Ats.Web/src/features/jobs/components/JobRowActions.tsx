import { useTranslation } from 'react-i18next';
import { Dropdown, IconButton, type DropdownAction } from '@/components/ui';
import type { Job } from '@/types/job';

export type JobAction = 'view' | 'edit' | 'publish' | 'close' | 'republish' | 'archive';

interface JobRowActionsProps {
  job: Job;
  canManage: boolean;
  onAction: (job: Job, action: JobAction) => void;
}

function KebabIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
    </svg>
  );
}

/* Only a published job has a public page. The other items need canManage and offer only the
   transitions Job.cs allows. */
export function JobRowActions({ job, canManage, onAction }: JobRowActionsProps) {
  const { t } = useTranslation();

  const items: DropdownAction[] = [];
  if (job.status === 'Published') {
    items.push({ key: 'view', label: t('jobs.action.view'), onSelect: () => onAction(job, 'view') });
  }
  if (canManage && job.status !== 'Archived') {
    items.push({ key: 'edit', label: t('jobs.action.edit'), onSelect: () => onAction(job, 'edit') });
  }
  if (canManage && job.status === 'Draft') {
    items.push({ key: 'publish', label: t('jobs.action.publish'), onSelect: () => onAction(job, 'publish') });
  }
  if (canManage && job.status === 'Published') {
    items.push({ key: 'close', label: t('jobs.action.close'), onSelect: () => onAction(job, 'close') });
  }
  if (canManage && job.canBeRepublished) {
    items.push({ key: 'republish', label: t('jobs.action.republish'), onSelect: () => onAction(job, 'republish') });
  }
  if (canManage && job.status !== 'Archived') {
    items.push({
      key: 'archive',
      label: t('jobs.action.archive'),
      tone: 'danger',
      separatorBefore: true,
      onSelect: () => onAction(job, 'archive'),
    });
  }

  if (items.length === 0) return null;

  return (
    <Dropdown
      align="end"
      items={items}
      trigger={<IconButton aria-label={t('jobs.rowActions')} icon={<KebabIcon />} />}
    />
  );
}
