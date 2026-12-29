import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Status, Table, TableSkeletonRows, THead, TBody, TR, TH, TD } from '@/components/ui';
import { jobStatusTone } from '@/lib/statusColors';
import type { Job, JobListItem } from '@/types/job';
import { JobRowActions, type JobAction } from './JobRowActions';

interface JobsTableProps {
  jobs: JobListItem[];
  canManage: boolean;
  onAction: (job: Job, action: JobAction) => void;
}

const applicationsPathOf = (job: Job) => `/applications?job=${job.id}`;

function JobStatusNote({ job }: { job: Job }) {
  const { t, i18n } = useTranslation();
  if (job.status === 'Published' && job.expiresAtUtc) {
    const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(new Date(job.expiresAtUtc));
    return t('jobs.expiresOn', { date });
  }
  if (job.status === 'Closed' && job.closeReason) return t(`jobs.closeReason.${job.closeReason}`);
  return null;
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
      <TH className="sr-only">{t('jobs.rowActions')}</TH>
    </TR>
  );
}

export function JobsTable({ jobs, canManage, onAction }: JobsTableProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Table>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        {jobs.map((job) => (
          <TR key={job.id} onClick={() => navigate(applicationsPathOf(job))}>
            <TD place="title">
              <Link
                to={applicationsPathOf(job)}
                onClick={(event) => event.stopPropagation()}
                className="font-bold hover:underline"
              >
                {job.title}
              </Link>
              {job.department && <p className="text-sm text-text-muted max-md:hidden">{job.department}</p>}
              <p className="text-sm text-text-muted md:hidden">
                <JobStatusNote job={job} />
              </p>
            </TD>
            <TD>
              {[job.city, t(`workArrangement.${job.workArrangement}`)].filter(Boolean).join(', ')}
            </TD>
            <TD place="wide">
              {t(`employmentType.${job.employmentType}`)}
              <p className="text-sm text-text-muted">{t(`experienceLevel.${job.experienceLevel}`)}</p>
            </TD>
            <TD className="text-right tabular-nums">
              <span className="max-md:hidden">{job.applicationCount}</span>
              <span className="md:hidden">{t('applications.rows', { count: job.applicationCount })}</span>
            </TD>
            <TD place="corner">
              <Status tone={jobStatusTone[job.status]}>{t(`status.${job.status}`)}</Status>
              <p className="text-sm text-text-muted max-md:hidden">
                <JobStatusNote job={job} />
              </p>
            </TD>
            {/* Menu clicks bubble through the portal to the row, which would navigate away. */}
            <TD place="action" className="text-right" onClick={(event) => event.stopPropagation()}>
              <JobRowActions job={job} canManage={canManage} onAction={onAction} />
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export function JobsTableSkeleton() {
  return (
    <Table>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        <TableSkeletonRows places={['title', 'line', 'wide', 'hidden', 'corner', 'hidden']} />
      </TBody>
    </Table>
  );
}
