import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field, Input } from '@/components/ui';

interface CurrentPasswordFieldProps {
  error: string | undefined;
  registration: UseFormRegisterReturn;
}

export function CurrentPasswordField({ error, registration }: CurrentPasswordFieldProps) {
  const { t } = useTranslation();

  return (
    <Field label={t('candidateSettings.currentPassword')} error={error}>
      {({ id, describedById, invalid }) => (
        <Input
          id={id}
          type="password"
          autoComplete="current-password"
          aria-describedby={describedById}
          invalid={invalid}
          {...registration}
        />
      )}
    </Field>
  );
}
