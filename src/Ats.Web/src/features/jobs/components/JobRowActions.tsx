import { EllipsisVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dropdown, IconButton, type DropdownAction } from '@/components/ui';
import type { Job } from '@/types/job';

export type JobAction = 'view' | 'edit' | 'publish' | 'close' | 'republish' | 'archive';

interface JobRowActionsProps {
  job: Job;
  canManage: boolean;
  onAction: (action: JobAction) => void;
}

/* Only a published job has a public page. The other items need canManage and offer only the
   transitions Job.cs allows. */
export function JobRowActions({ job, canManage, onAction }: JobRowActionsProps) {
  const { t } = useTranslation();

  const items: DropdownAction[] = [];
  if (job.status === 'Published') {
    items.push({ key: 'view', label: t('jobs.action.view'), onSelect: () => onAction('view') });
  }
  if (canManage && job.status !== 'Archived') {
    items.push({ key: 'edit', label: t('jobs.action.edit'), onSelect: () => onAction('edit') });
  }
  if (canManage && job.status === 'Draft') {
    items.push({ key: 'publish', label: t('jobs.action.publish'), onSelect: () => onAction('publish') });
  }
  if (canManage && job.status === 'Published') {
    items.push({ key: 'close', label: t('jobs.action.close'), onSelect: () => onAction('close') });
  }
  if (canManage && job.canBeRepublished) {
    items.push({ key: 'republish', label: t('jobs.action.republish'), onSelect: () => onAction('republish') });
  }
  if (canManage && job.status !== 'Archived') {
    items.push({
      key: 'archive',
      label: t('jobs.action.archive'),
      tone: 'danger',
      separatorBefore: true,
      onSelect: () => onAction('archive'),
    });
  }

  if (items.length === 0) return null;

  return (
    <Dropdown
      align="end"
      items={items}
      trigger={<IconButton aria-label={t('jobs.rowActions', { title: job.title })} icon={<EllipsisVertical size={18} aria-hidden="true" />} />}
    />
  );
}
