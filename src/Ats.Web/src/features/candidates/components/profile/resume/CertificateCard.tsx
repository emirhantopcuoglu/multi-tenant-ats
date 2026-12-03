import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Award } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Field, Input } from '@/components/ui';
import type { CandidateCertificate } from '../../../resumeApi';
import { formatMonth } from '../../../resumeFormat';
import {
  addTextIssue,
  cleanText,
  fromIsoMonth,
  monthYearError,
  monthYearSchema,
  RESUME_TEXT_MAX_LENGTH,
  toIsoMonth,
} from '../../../resumeRules';
import { MonthYearPicker } from './MonthYearPicker';
import { ResumeFormActions, ResumeSectionCard } from './ResumeSectionCard';
import { useEntrySaver } from './useEntrySaver';

export function CertificateCard({ certificates }: { certificates: CandidateCertificate[] }) {
  const { i18n } = useTranslation();

  return (
    <ResumeSectionCard
      section="certificates"
      icon={Award}
      entries={certificates}
      summarize={(certificate) => ({
        title: certificate.name,
        subtitle: certificate.issuer,
        meta: formatMonth(certificate.issuedOn, i18n.language),
      })}
      renderForm={(certificate, onDone) => <CertificateForm certificate={certificate} onDone={onDone} />}
    />
  );
}

function CertificateForm({ certificate, onDone }: { certificate: CandidateCertificate | null; onDone: () => void }) {
  const { t } = useTranslation();
  const { save, isSaving } = useEntrySaver('certificates', certificate?.id ?? null, onDone);

  const schema = useMemo(
    () =>
      z
        .object({ name: z.string(), issuer: z.string(), issuedOn: monthYearSchema })
        .superRefine((values, ctx) => {
          addTextIssue(ctx, 'name', values.name, RESUME_TEXT_MAX_LENGTH, t);
          addTextIssue(ctx, 'issuer', values.issuer, RESUME_TEXT_MAX_LENGTH, t);
          const dateError = monthYearError(values.issuedOn, t);
          if (dateError) ctx.addIssue({ code: 'custom', path: ['issuedOn'], message: dateError });
        }),
    [t],
  );

  const { register, control, handleSubmit, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: certificate?.name ?? '',
      issuer: certificate?.issuer ?? '',
      issuedOn: fromIsoMonth(certificate?.issuedOn ?? null),
    },
  });

  const onSubmit = handleSubmit(({ name, issuer, issuedOn }) =>
    save({ name: cleanText(name), issuer: cleanText(issuer), issuedOn: toIsoMonth(issuedOn) }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label={t('candidateProfile.certificates.name')} error={formState.errors.name?.message}>
        {({ id, describedById, invalid }) => (
          <Input
            id={id}
            maxLength={RESUME_TEXT_MAX_LENGTH}
            placeholder={t('candidateProfile.certificates.namePlaceholder')}
            aria-describedby={describedById}
            invalid={invalid}
            {...register('name')}
          />
        )}
      </Field>

      <Field label={t('candidateProfile.certificates.issuer')} error={formState.errors.issuer?.message}>
        {({ id, describedById, invalid }) => (
          <Input
            id={id}
            maxLength={RESUME_TEXT_MAX_LENGTH}
            placeholder={t('candidateProfile.certificates.issuerPlaceholder')}
            aria-describedby={describedById}
            invalid={invalid}
            {...register('issuer')}
          />
        )}
      </Field>

      <div className="sm:max-w-[calc(50%-0.5rem)]">
        <Controller
          control={control}
          name="issuedOn"
          render={({ field, fieldState }) => (
            <MonthYearPicker
              legend={t('candidateProfile.certificates.issuedOn')}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      </div>

      <ResumeFormActions onCancel={onDone} canSave={!isSaving && (certificate === null || formState.isDirty)} />
    </form>
  );
}
