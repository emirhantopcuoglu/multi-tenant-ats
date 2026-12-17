import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui';
import { fullName, useUsers } from '@/features/users/useUsers';
import { cn } from '@/lib/cn';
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
  const hintId = useId();
  const isFull = selectedIds.length >= MAX_INTERVIEWERS;
  const isOverLimit = selectedIds.length > MAX_INTERVIEWERS;

  return (
    <div className="space-y-2">
      {/* A flex column, not space-y: the checkboxes are inline and would sit side by side. */}
      <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
        {usersQuery.isLoading ? (
          <p className="text-sm text-text-muted">{t('interviews.form.loadingUsers')}</p>
        ) : (usersQuery.data?.length ?? 0) === 0 ? (
          <p className="text-sm text-text-muted">{t('interviews.form.noUsers')}</p>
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
                aria-describedby={isBlocked ? hintId : undefined}
                onChange={() => onToggle(user.id)}
              />
            );
          })
        )}
      </div>

      <p id={hintId} className={cn('text-sm', isOverLimit ? 'text-danger' : 'text-text-muted')}>
        {isOverLimit
          ? t('interviews.form.interviewersOverLimit', {
              count: MAX_INTERVIEWERS,
              selected: selectedIds.length,
            })
          : t('interviews.form.interviewersLimit', { count: MAX_INTERVIEWERS })}
      </p>
    </div>
  );
}
