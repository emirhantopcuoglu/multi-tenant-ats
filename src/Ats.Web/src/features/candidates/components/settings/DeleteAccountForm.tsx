import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button, Field, FieldGroup, Input, ModalActions, useToast } from '@/components/ui';
import { toApiError } from '@/lib/problemDetails';
import { useDeleteCandidateAccount } from '../../useCandidateAccount';
import { CurrentPasswordField } from './CurrentPasswordField';

/* The same in every language. */
const CONFIRMATION_WORD = 'DELETE';

/* Deleting is permanent, so on top of the password the candidate types a word. */
export function DeleteAccountForm({ onCancel }: { onCancel: () => void }) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const deleteAccount = useDeleteCandidateAccount();

  const schema = useMemo(
    () =>
      z.object({
        currentPassword: z.string().min(1, t('validation.required')),
        confirmationWord: z
          .string()
          .refine(
            (word): boolean => word === CONFIRMATION_WORD,
            t('candidateSettings.delete.wordMismatch', { word: CONFIRMATION_WORD }),
          ),
      }),
    [t],
  );
  const { register, handleSubmit, setError, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', confirmationWord: '' },
  });
  const { errors } = formState;

  const onSubmit = handleSubmit(({ currentPassword }) => {
    deleteAccount.mutate(
      { currentPassword },
      {
        onSuccess: ({ deletionDueAtUtc }) => {
          const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(new Date(deletionDueAtUtc));
          toast({
            title: t('cancelAccountDeletion.title'),
            description: t('candidateSettings.delete.scheduled', { date }),
            tone: 'success',
          });
        },
        onError: (error) => {
          if (toApiError(error).code === 'candidate_account.invalid_current_password') {
            setError('currentPassword', { message: t('candidateSettings.currentPasswordWrong') }, { shouldFocus: true });
          } else {
            toast({
              title: t('candidateSettings.delete.failed'),
              description: t('authError.tryLater.candidate'),
              tone: 'danger',
            });
          }
        },
      },
    );
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FieldGroup>
        <CurrentPasswordField error={errors.currentPassword?.message} registration={register('currentPassword')} />
        <Field
          label={t('candidateSettings.delete.wordLabel', { word: CONFIRMATION_WORD })}
          error={errors.confirmationWord?.message}
        >
          {({ id, describedById, invalid }) => (
            <Input
              id={id}
              autoComplete="off"
              autoCapitalize="characters"
              aria-describedby={describedById}
              invalid={invalid}
              {...register('confirmationWord')}
            />
          )}
        </Field>
      </FieldGroup>
      <ModalActions>
        <Button variant="secondary" onClick={onCancel} disabled={deleteAccount.isPending}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="danger" disabled={deleteAccount.isPending}>
          {t('candidateSettings.delete.confirm')}
        </Button>
      </ModalActions>
    </form>
  );
}
