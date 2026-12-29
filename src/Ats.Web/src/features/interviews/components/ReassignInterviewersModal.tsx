import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from '@/components/ui';
import type { ReassignInterviewersRequest } from '@/types/interview';
import { MAX_INTERVIEWERS } from '../scheduleValidation';
import { InterviewerPicker } from './InterviewerPicker';

interface ReassignInterviewersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interviewerUserIds: string[];
  submitting: boolean;
  onConfirm: (body: ReassignInterviewersRequest) => void;
}

/* Sends the whole panel, matching the endpoint, so concurrent edits can't interleave. */
export function ReassignInterviewersModal({
  open,
  onOpenChange,
  interviewerUserIds,
  submitting,
  onConfirm,
}: ReassignInterviewersModalProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string[]>(interviewerUserIds);

  // Re-seed only when the dialog opens (during render), so a background refetch doesn't discard an
  // in-progress selection.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) setSelected(interviewerUserIds);
  }

  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((existing) => existing !== id) : [...current, id],
    );

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('interviews.reassign.title')}
      description={t('interviews.reassign.description')}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => onConfirm({ interviewerUserIds: selected })}
            /* The backend rejects an empty or oversized panel. */
            disabled={submitting || selected.length === 0 || selected.length > MAX_INTERVIEWERS}
          >
            {t('interviews.reassign.confirm')}
          </Button>
        </>
      }
    >
      <InterviewerPicker selectedIds={selected} onToggle={toggle} />

      {selected.length === 0 && (
        <p className="mt-2 text-sm font-semibold text-danger">{t('interviews.reassign.atLeastOne')}</p>
      )}
    </Modal>
  );
}
