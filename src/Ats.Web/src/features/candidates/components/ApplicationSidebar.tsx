import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses } from '@/components/ui';
import { formatDayAndTime } from '@/lib/formatDay';
import type { CandidateApplicationDetail, CandidateInterest, CandidateInterview } from '../candidateApplicationsApi';
import { isAhead } from '../nextInterview';
import { CandidateInterviewStatus } from './CandidateInterviewStatus';
import { InterestHistory } from './InterestHistory';

interface ApplicationSidebarProps {
  detail: CandidateApplicationDetail;
  /* The ones the box at the top doesn't show. */
  interviews: CandidateInterview[];
  nowMs: number;
  onWithdraw: () => void;
}

export function ApplicationSidebar({ detail, interviews, nowMs, onWithdraw }: ApplicationSidebarProps) {
  const { t, i18n } = useTranslation();
  const { profileViews, cvDownloads } = detail;
  // The box at the top already links to the job once withdrawn.
  const hasActions = detail.status !== 'Withdrawn';

  if (!hasActions && !profileViews && !cvDownloads && interviews.length === 0) return null;

  return (
    <aside className="sheet-padding grid min-w-0 content-start gap-7 border-border py-5 max-md:border-t md:border-l md:py-6.5">
      {(profileViews || cvDownloads) && (
        <Section title={t('candidatePortal.tracking.interest.title')}>
          {profileViews && (
            <InterestRow label={t('candidatePortal.tracking.interest.profileViews')} interest={profileViews} />
          )}
          {cvDownloads && (
            <InterestRow label={t('candidatePortal.tracking.interest.cvDownloads')} interest={cvDownloads} />
          )}
        </Section>
      )}

      {interviews.length > 0 && (
        <Section
          title={
            interviews.length < detail.interviews.length
              ? t('candidatePortal.tracking.otherInterviews')
              : t('candidatePortal.tracking.interviews')
          }
        >
          {interviews.map((interview) => (
            <Row
              key={interview.id}
              label={
                <>
                  <span className="block text-text">{t(`candidatePortal.interviewName.${interview.type}`)}</span>
                  <span className="text-text-muted">{formatDayAndTime(interview.scheduledAtUtc, i18n.language)}</span>
                </>
              }
            >
              <CandidateInterviewStatus status={interview.status} isAhead={isAhead(interview, nowMs)} />
            </Row>
          ))}
        </Section>
      )}

      {hasActions && (
        <div className="flex flex-wrap gap-2.5">
          <Link to={`/${detail.companySlug}/jobs/${detail.jobSlug}`} className={buttonClasses('secondary')}>
            {t('candidatePortal.tracking.viewJob')}
          </Link>
          {detail.status === 'Active' && (
            <Button variant="dangerSecondary" onClick={onWithdraw}>
              {t('candidatePortal.withdraw.action')}
            </Button>
          )}
        </div>
      )}
    </aside>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-extrabold tracking-tight">{title}</h2>
      <ul className="border-y border-border">{children}</ul>
    </section>
  );
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 border-b border-border py-3 last:border-0">
      <span>{label}</span>
      {children}
    </li>
  );
}

function InterestRow({ label, interest }: { label: string; interest: CandidateInterest }) {
  const { t } = useTranslation();

  return (
    <li className="border-b border-border py-3.5 last:border-0">
      <p className="flex flex-wrap justify-between gap-x-4">
        <b>{label}</b>
        <span className="text-text-muted">
          {t('candidatePortal.tracking.interest.total', { count: interest.totalCount })}
        </span>
      </p>
      <InterestHistory interest={interest} />
    </li>
  );
}
