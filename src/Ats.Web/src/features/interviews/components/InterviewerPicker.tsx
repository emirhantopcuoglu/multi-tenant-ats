import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui';
import { fullName, useUsers } from '@/features/users/useUsers';
import { MAX_INTERVIEWERS } from '../scheduleValidation';

interface InterviewerPickerProps {
  selectedIds: string[];
  onToggle: (id: string) => void;
}

/* Shared by the schedule and reassign forms. A full panel disables the unticked names, so a panel
   booked before the limit existed can only shrink. */
export function InterviewerPicker({ selectedIds, onToggle }: InterviewerPickerProps) {
  const { t } = useTranslation();
  const usersQuery = useUsers();
  const limitId = useId();
  const isFull = selectedIds.length >= MAX_INTERVIEWERS;
  const isOverLimit = selectedIds.length > MAX_INTERVIEWERS;

  return (
    <fieldset>
      <legend id={limitId} className="mb-2.5 font-semibold">
        {t('interviews.form.interviewersLimit', { count: MAX_INTERVIEWERS })}
      </legend>
      <div className="grid gap-x-4 gap-y-2.5 md:grid-cols-2">
        {usersQuery.isLoading ? (
          <p className="text-text-muted">{t('interviews.form.loadingUsers')}</p>
        ) : (usersQuery.data?.length ?? 0) === 0 ? (
          <p className="text-text-muted">{t('interviews.form.noUsers')}</p>
        ) : (
          usersQuery.data?.map((user) => {
            const isSelected = selectedIds.includes(user.id);
            const isBlocked = isFull && !isSelected;
            return (
              <Checkbox
                key={user.id}
                label={fullName(user)}
                checked={isSelected}
                disabled={isBlocked}
                aria-describedby={isBlocked ? limitId : undefined}
                onChange={() => onToggle(user.id)}
              />
            );
          })
        )}
      </div>

      {isOverLimit && (
        <p className="mt-2 text-sm font-semibold text-danger">
          {t('interviews.form.interviewersOverLimit', { count: MAX_INTERVIEWERS, selected: selectedIds.length })}
        </p>
      )}
    </fieldset>
  );
}
