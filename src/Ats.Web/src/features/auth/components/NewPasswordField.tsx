import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field, Input } from '@/components/ui';
import type { Audience } from '../audience';
import { PASSWORD_MIN_LENGTH } from '../passwordRules';

interface NewPasswordFieldProps {
  audience: Audience;
  label: string;
  error: string | undefined;
  registration: UseFormRegisterReturn;
}

/* Choosing a password, with the rules in view before anything is typed. */
export function NewPasswordField({ audience, label, error, registration }: NewPasswordFieldProps) {
  const { t } = useTranslation();

  return (
    <Field label={label} hint={audience === 'company' && !error && t('signUp.passwordHint')} error={error}>
      {({ id, describedById, invalid }) => (
        <Input
          id={id}
          type="password"
          autoComplete="new-password"
          placeholder={t('signUp.passwordPlaceholder', { count: PASSWORD_MIN_LENGTH })}
          aria-describedby={describedById}
          invalid={invalid}
          {...registration}
        />
      )}
    </Field>
  );
}
