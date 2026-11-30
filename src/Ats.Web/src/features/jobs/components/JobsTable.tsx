import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Badge, Skeleton, Table, THead, TBody, TR, TH, TD } from '@/components/ui';
import { jobStatusTone } from '@/lib/statusColors';
import type { Job, JobListItem } from '@/types/job';
import { JobRowActions, type JobAction } from './JobRowActions';

interface JobsTableProps {
  jobs: JobListItem[];
  canManage: boolean;
  onAction: (job: Job, action: JobAction) => void;
}

const SKELETON_ROW_COUNT = 6;
const COLUMN_COUNT = 9;

const applicationsPathOf = (job: Job) => `/applications?job=${job.id}`;

function ColumnHeaders() {
  const { t } = useTranslation();
  return (
    <TR>
      <TH>{t('jobs.col.title')}</TH>
      <TH>{t('jobs.col.location')}</TH>
      <TH>{t('jobs.col.type')}</TH>
      <TH>{t('jobs.col.level')}</TH>
      <TH>{t('jobs.col.workArrangement')}</TH>
      <TH className="text-right">{t('jobs.col.applications')}</TH>
      <TH>{t('jobs.col.status')}</TH>
      <TH>{t('jobs.col.created')}</TH>
      <TH className="sr-only">{t('jobs.rowActions')}</TH>
    </TR>
  );
}

export function JobsTable({ jobs, canManage, onAction }: JobsTableProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dateFormatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });

  return (
    <Table>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        {jobs.map((job) => (
          <TR
            key={job.id}
            interactive
            onClick={() => navigate(applicationsPathOf(job))}
            className="cursor-pointer"
          >
            <TD className="font-medium">
              <Link
                to={applicationsPathOf(job)}
                onClick={(event) => event.stopPropagation()}
                className="hover:text-accent"
              >
                {job.title}
              </Link>
              {job.department && <p className="text-xs font-normal text-text-muted">{job.department}</p>}
            </TD>
            <TD className="text-text-muted">{job.city || '—'}</TD>
            <TD className="text-text-muted">{t(`employmentType.${job.employmentType}`)}</TD>
            <TD className="text-text-muted">{t(`experienceLevel.${job.experienceLevel}`)}</TD>
            <TD className="text-text-muted">{t(`workArrangement.${job.workArrangement}`)}</TD>
            <TD className="text-right tabular-nums">{job.applicationCount}</TD>
            <TD>
              <Badge tone={jobStatusTone[job.status]} dot>
                {t(`status.${job.status}`)}
              </Badge>
              {job.status === 'Published' && job.expiresAtUtc && (
                <p className="mt-1 whitespace-nowrap text-xs text-text-muted">
                  {t('jobs.expiresOn', { date: dateFormatter.format(new Date(job.expiresAtUtc)) })}
                </p>
              )}
              {job.status === 'Closed' && job.closeReason && (
                <p className="mt-1 whitespace-nowrap text-xs text-text-muted">
                  {t(`jobs.closeReason.${job.closeReason}`)}
                </p>
              )}
            </TD>
            <TD className="whitespace-nowrap text-text-muted">
              {dateFormatter.format(new Date(job.createdAtUtc))}
            </TD>
            {/* Menu clicks bubble through the portal to the row, which would navigate away. */}
            <TD className="text-right" onClick={(event) => event.stopPropagation()}>
              <JobRowActions job={job} canManage={canManage} onAction={onAction} />
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

/* Same column count, so the table doesn't reflow. */
export function JobsTableSkeleton() {
  return (
    <Table>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        {Array.from({ length: SKELETON_ROW_COUNT }).map((_, rowIndex) => (
          <TR key={rowIndex} interactive>
            {Array.from({ length: COLUMN_COUNT }).map((__, cellIndex) => (
              <TD key={cellIndex}>
                <Skeleton className="h-4 w-full max-w-28" />
              </TD>
            ))}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
