import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button, Field, FieldGroup, FieldRow, Input, useToast } from '@/components/ui';
import { NewPasswordField } from '@/features/auth/components/NewPasswordField';
import { createPasswordSchema } from '@/features/auth/passwordRules';
import { toApiError } from '@/lib/problemDetails';
import { useChangeCandidatePassword } from '../../useCandidateProfile';
import { CurrentPasswordField } from './CurrentPasswordField';
import { SheetSection } from '@/components/layout/SheetSection';

export function PasswordSection() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const changePassword = useChangeCandidatePassword();

  const schema = useMemo(
    () =>
      z
        .object({
          currentPassword: z.string().min(1, t('validation.required')),
          newPassword: createPasswordSchema(t, 'candidate'),
          repeatedPassword: z.string(),
        })
        .refine((values) => values.newPassword === values.repeatedPassword, {
          path: ['repeatedPassword'],
          message: t('validation.passwordMismatch'),
        }),
    [t],
  );
  const { register, handleSubmit, reset, setError, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', repeatedPassword: '' },
  });
  const { errors } = formState;

  const onSubmit = handleSubmit(({ currentPassword, newPassword }) => {
    changePassword.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          toast({ title: t('candidateSettings.password.changed'), tone: 'success' });
          reset();
        },
        onError: (error) => {
          if (toApiError(error).code === 'candidate_profile.invalid_current_password') {
            setError('currentPassword', { message: t('candidateSettings.currentPasswordWrong') }, { shouldFocus: true });
          } else {
            toast({
              title: t('passwordReset.failed'),
              description: t('authError.tryLater.candidate'),
              tone: 'danger',
            });
          }
        },
      },
    );
  });

  return (
    <SheetSection
      title={t('candidateSettings.password.title')}
      description={t('candidateSettings.password.description')}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-3.5">
        <FieldGroup>
          <CurrentPasswordField error={errors.currentPassword?.message} registration={register('currentPassword')} />
          <FieldRow isStackedOnPhones>
            <NewPasswordField
              audience="candidate"
              label={t('passwordReset.newPassword')}
              error={errors.newPassword?.message}
              registration={register('newPassword')}
            />
            <Field label={t('passwordReset.repeatedPassword')} error={errors.repeatedPassword?.message}>
              {({ id, describedById, invalid }) => (
                <Input
                  id={id}
                  type="password"
                  autoComplete="new-password"
                  aria-describedby={describedById}
                  invalid={invalid}
                  {...register('repeatedPassword')}
                />
              )}
            </Field>
          </FieldRow>
        </FieldGroup>
        <Button type="submit" disabled={changePassword.isPending}>
          {t('candidateSettings.password.submit')}
        </Button>
      </form>
    </SheetSection>
  );
}
