import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, useToast } from '@/components/ui';
import type { InterviewDetail } from '@/types/interview';
import { useInterviewErrors } from '../useInterviewErrors';
import { useInterviewActions } from '../useInterviews';
import { NoShowModal } from './NoShowModal';

interface OutcomeButtonsProps {
  interview: InterviewDetail;
  /* On a lilac banner. */
  isHighlighted: boolean;
}

/* From the start of the interview on: it took place, or someone didn't come. */
export function OutcomeButtons({ interview, isHighlighted }: OutcomeButtonsProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { actionMessage } = useInterviewErrors();
  const { complete, noShow } = useInterviewActions(interview.id);
  const [isNoShowOpen, setIsNoShowOpen] = useState(false);
  const isBusy = complete.isPending || noShow.isPending;

  const onError = (error: unknown) => toast({ title: actionMessage(error), tone: 'danger' });
  const markCompleted = () =>
    complete.mutate(undefined, {
      onSuccess: () => toast({ title: t('interviews.toast.completed'), tone: 'success' }),
      onError,
    });

  // During the interview, joining the room is the main action.
  const isMainAction = interview.isAwaitingOutcome;
  const quiet = isHighlighted ? 'onHighlightSecondary' : 'secondary';
  const main = isHighlighted ? 'onHighlight' : 'primary';

  return (
    <>
      {interview.canMarkNoShow && (
        <Button variant={quiet} onClick={() => setIsNoShowOpen(true)} disabled={isBusy}>
          {t('interviews.action.noShow')}
        </Button>
      )}
      {interview.canComplete && (
        <Button variant={isMainAction ? main : quiet} onClick={markCompleted} disabled={isBusy}>
          {t('interviews.action.complete')}
        </Button>
      )}
      <NoShowModal
        open={isNoShowOpen}
        onOpenChange={setIsNoShowOpen}
        submitting={noShow.isPending}
        onConfirm={(body) =>
          noShow.mutate(body, {
            onSuccess: () => {
              setIsNoShowOpen(false);
              toast({ title: t('interviews.toast.noShow'), tone: 'success' });
            },
            onError,
          })
        }
      />
    </>
  );
}
