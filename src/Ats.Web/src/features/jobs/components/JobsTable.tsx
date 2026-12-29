import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Status, Table, TableSkeletonRows, THead, TBody, TR, TH, TD } from '@/components/ui';
import { formatDay } from '@/lib/formatDay';
import { inlineLabel } from '@/lib/inlineLabel';
import { jobStatusTone } from '@/lib/statusColors';
import type { Job, JobListItem } from '@/types/job';
import { JobRowActions, type JobAction } from './JobRowActions';

interface JobsTableProps {
  jobs: JobListItem[];
  canManage: boolean;
  onAction: (job: JobListItem, action: JobAction) => void;
}

const applicationsPathOf = (job: Job) => `/applications?job=${job.id}`;

/* When the job ends, or why it isn't open. */
function JobNote({ job }: { job: Job }) {
  const { t, i18n } = useTranslation();
  if (job.status === 'Draft') return t('jobs.notPublished');
  if (job.status === 'Published') {
    return job.expiresAtUtc && t('jobs.expiresOn', { date: formatDay(job.expiresAtUtc, i18n.language) });
  }
  return job.closeReason && t(`jobs.closeReason.${job.closeReason}`);
}

function ColumnHeaders() {
  const { t } = useTranslation();
  return (
    <TR>
      <TH>{t('jobs.col.title')}</TH>
      <TH>{t('jobs.col.location')}</TH>
      <TH place="wide">{t('jobs.col.type')}</TH>
      <TH className="text-right">{t('jobs.col.applications')}</TH>
      <TH>{t('jobs.col.status')}</TH>
      <TH className="sr-only">{t('jobs.col.actions')}</TH>
    </TR>
  );
}

function JobRow({ job, canManage, onAction }: { job: JobListItem } & Omit<JobsTableProps, 'jobs'>) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const inline = (label: string) => inlineLabel(label, i18n.language);

  return (
    <TR onClick={() => navigate(applicationsPathOf(job))}>
      <TD place="title">
        <Link
          to={applicationsPathOf(job)}
          onClick={(event) => event.stopPropagation()}
          className="wrap-anywhere font-bold hover:underline"
        >
          {job.title}
        </Link>
        {/* Only the title has to leave room for the status next to it. */}
        <p className="text-text-muted max-md:-mr-14">
          <JobNote job={job} />
        </p>
      </TD>
      <TD>{[job.city, inline(t(`workArrangement.${job.workArrangement}`))].filter(Boolean).join(', ')}</TD>
      <TD place="wide">
        {t(`employmentType.${job.employmentType}`)}
        <p className="whitespace-nowrap text-text-muted">
          {t('public.experience', { level: inline(t(`experienceLevel.${job.experienceLevel}`)) })}
        </p>
      </TD>
      <TD className="tabular-nums md:text-right">
        <span className="max-md:hidden">{job.applicationCount.toLocaleString(i18n.language)}</span>
        <span className="md:hidden">{t('applications.rows', { count: job.applicationCount })}</span>
      </TD>
      <TD place="corner">
        <Status tone={jobStatusTone[job.status]}>{t(`status.${job.status}`)}</Status>
      </TD>
      {/* Menu clicks bubble through the portal to the row, which would navigate away. */}
      <TD place="action" className="text-right" onClick={(event) => event.stopPropagation()}>
        <JobRowActions job={job} canManage={canManage} onAction={(action) => onAction(job, action)} />
      </TD>
    </TR>
  );
}

export function JobsTable({ jobs, canManage, onAction }: JobsTableProps) {
  return (
    <Table isFlush>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        {jobs.map((job) => (
          <JobRow key={job.id} job={job} canManage={canManage} onAction={onAction} />
        ))}
      </TBody>
    </Table>
  );
}

export function JobsTableSkeleton() {
  return (
    <Table isFlush>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        <TableSkeletonRows places={['title', 'line', 'wide', 'hidden', 'corner', 'hidden']} />
      </TBody>
    </Table>
  );
}
