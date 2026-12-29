import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button, Field, Input, Notice } from '@/components/ui';
import type { Audience } from '../audience';

/* Asks for an address to send a link to. */
export function EmailForm({ audience, onSend }: { audience: Audience; onSend: (email: string) => Promise<void> }) {
  const { t } = useTranslation();
  const [hasFailed, setHasFailed] = useState(false);

  const schema = useMemo(() => z.object({ email: z.string().email(t('validation.email')) }), [t]);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setHasFailed(false);
    try {
      await onSend(email);
    } catch {
      // The server never says that an address is unknown, so this is the network or the rate limit.
      setHasFailed(true);
    }
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4.5" noValidate>
      {hasFailed && (
        <Notice tone="danger" role="alert" title={t('accountLink.sendFailed')}>
          {t(`authError.tryLater.${audience}`)}
        </Notice>
      )}
      <Field label={t('auth.email')} error={formState.errors.email?.message}>
        {({ id, describedById, invalid }) => (
          <Input
            id={id}
            type="email"
            autoComplete="email"
            placeholder={t('auth.emailPlaceholder')}
            aria-describedby={describedById}
            invalid={invalid}
            {...register('email')}
          />
        )}
      </Field>
      <Button type="submit" disabled={formState.isSubmitting}>
        {t('accountLink.send')}
      </Button>
    </form>
  );
}
