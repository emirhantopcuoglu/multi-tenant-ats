import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses, EmptyState, Pagination } from '@/components/ui';
import { PublicLayout } from '@/features/public/components/PublicLayout';
import { daysFromToday } from '@/lib/formatDay';
import type { PagedResult } from '@/types/pagination';
import type { CandidateInterviewSummary } from '../candidateInterviewsApi';
import { InterviewRow, InterviewRowSkeleton } from '../components/InterviewRow';
import { LaterInterviewBanner, TodayInterviewBanner } from '../components/InterviewsBanner';
import { ProgressBanner } from '../components/ProgressBanner';
import { findNextInterview, isAhead } from '../nextInterview';
import { useCandidateInterviews } from '../useCandidateInterviews';

const PAGE_SIZE = 10;

export function CandidateInterviewsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const interviews = useCandidateInterviews(page, PAGE_SIZE);

  const handlePageChange = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <PublicLayout title={t('candidatePortal.interviews.title')} isFlush>
      {interviews.isLoading ? (
        <div aria-busy="true" aria-label={t('common.loading')}>
          <InterviewRowSkeleton />
          <InterviewRowSkeleton />
          <InterviewRowSkeleton />
        </div>
      ) : interviews.isError ? (
        <div className="sheet-padding">
          <EmptyState
            title={t('candidatePortal.interviews.loadError')}
            action={<Button onClick={() => void interviews.refetch()}>{t('candidatePortal.retry')}</Button>}
          />
        </div>
      ) : !interviews.data?.totalCount ? (
        <div className="sheet-padding">
          <EmptyState
            title={t('candidatePortal.interviews.empty')}
            description={t('candidatePortal.interviews.emptyHint')}
            action={
              <Link to="/candidate/applications" className={buttonClasses('secondary')}>
                {t('candidatePortal.verifyEmail.goToApplications')}
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <InterviewList result={interviews.data} />
          {interviews.data.totalPages > 1 && (
            <div className="sheet-padding border-t border-border py-3.5">
              <Pagination page={page} pageCount={interviews.data.totalPages} onPageChange={handlePageChange} />
            </div>
          )}
        </>
      )}
    </PublicLayout>
  );
}

/* The first page starts with the interviews still ahead, so the box above the list belongs to it. */
function InterviewList({ result }: { result: PagedResult<CandidateInterviewSummary> }) {
  const { t } = useTranslation();
  const [openedAtMs] = useState(Date.now);
  const next = findNextInterview(result.items, openedAtMs);
  const isFirstPage = result.page === 1;
  const today = isFirstPage && next && daysFromToday(next.scheduledAtUtc) <= 0 ? next : null;

  return (
    <>
      {today && <TodayInterviewBanner interview={today} />}
      {isFirstPage && next && !today && <LaterInterviewBanner interview={next} />}
      {isFirstPage && !next && (
        <ProgressBanner title={t('candidatePortal.interviews.empty')}>
          {t('candidatePortal.tracking.waitingForInterview')}
        </ProgressBanner>
      )}
      <ul>
        {result.items
          .filter((interview) => interview !== today)
          .map((interview) => (
            <InterviewRow key={interview.id} interview={interview} isAhead={isAhead(interview, openedAtMs)} />
          ))}
      </ul>
    </>
  );
}
