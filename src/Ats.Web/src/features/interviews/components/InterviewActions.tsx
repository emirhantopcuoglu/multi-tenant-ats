import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, useToast } from '@/components/ui';
import type { InterviewDetail } from '@/types/interview';
import { useInterviewErrors } from '../useInterviewErrors';
import { useInterviewActions } from '../useInterviews';
import { CancelInterviewModal } from './CancelInterviewModal';
import { ReassignInterviewersModal } from './ReassignInterviewersModal';
import { RescheduleModal } from './RescheduleModal';

type OpenDialog = 'cancel' | 'reschedule' | 'reassign' | null;

/* Changes to an interview that hasn't started. The can* flags come from the server, not from the
   browser's clock. */
export function InterviewActions({ interview }: { interview: InterviewDetail }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { conflictMessage, actionMessage } = useInterviewErrors();
  const { cancel, reschedule, reassign } = useInterviewActions(interview.id);
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const isBusy = cancel.isPending || reschedule.isPending || reassign.isPending;

  const finish = (message: string) => {
    setOpenDialog(null);
    toast({ title: message, tone: 'success' });
  };
  const showError = (message: string) => toast({ title: message, tone: 'danger' });

  const dialogProps = (dialog: OpenDialog) => ({
    open: openDialog === dialog,
    onOpenChange: (open: boolean) => setOpenDialog(open ? dialog : null),
  });

  return (
    <>
      {/* Two to a row on phones; the third takes a whole one. */}
      <div className="flex flex-wrap gap-2.5 empty:hidden max-md:*:grow max-md:*:basis-[calc(50%-0.3125rem)]">
        {interview.canCancel && (
          <Button variant="dangerSecondary" onClick={() => setOpenDialog('cancel')} disabled={isBusy}>
            {t('interviews.action.cancel')}
          </Button>
        )}
        {interview.canReschedule && (
          <Button variant="secondary" onClick={() => setOpenDialog('reschedule')} disabled={isBusy}>
            {t('interviews.action.reschedule')}
          </Button>
        )}
        {interview.canReassignInterviewers && (
          <Button variant="secondary" onClick={() => setOpenDialog('reassign')} disabled={isBusy}>
            {t('interviews.action.reassign')}
          </Button>
        )}
      </div>

      <CancelInterviewModal
        {...dialogProps('cancel')}
        submitting={cancel.isPending}
        onConfirm={(body) =>
          cancel.mutate(body, {
            onSuccess: () => finish(t('interviews.toast.cancelled')),
            onError: (error) => showError(actionMessage(error)),
          })
        }
      />
      <RescheduleModal
        {...dialogProps('reschedule')}
        scheduledAtUtc={interview.scheduledAtUtc}
        durationMinutes={interview.durationMinutes}
        submitting={reschedule.isPending}
        onConfirm={(body, showConflict) =>
          reschedule.mutate(body, {
            onSuccess: () => finish(t('interviews.toast.rescheduled')),
            onError: (error) => {
              const conflict = conflictMessage(error);
              if (conflict) showConflict(conflict);
              else showError(actionMessage(error));
            },
          })
        }
      />
      <ReassignInterviewersModal
        {...dialogProps('reassign')}
        interviewerUserIds={interview.interviewerUserIds}
        submitting={reassign.isPending}
        onConfirm={(body) =>
          reassign.mutate(body, {
            onSuccess: () => finish(t('interviews.toast.reassigned')),
            // A new interviewer may already be booked at this time.
            onError: (error) => showError(conflictMessage(error) ?? actionMessage(error)),
          })
        }
      />
    </>
  );
}
