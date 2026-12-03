import { useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Briefcase } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Field, Input } from '@/components/ui';
import type { CandidateExperience } from '../../../resumeApi';
import { formatPeriod } from '../../../resumeFormat';
import {
  addPeriodIssues,
  addTextIssue,
  cleanText,
  fromIsoMonth,
  monthYearSchema,
  RESUME_TEXT_MAX_LENGTH,
  toIsoMonth,
} from '../../../resumeRules';
import { PeriodFields } from './PeriodFields';
import { ResumeFormActions, ResumeSectionCard } from './ResumeSectionCard';
import { useEntrySaver } from './useEntrySaver';

export function ExperienceCard({ experiences }: { experiences: CandidateExperience[] }) {
  const { t, i18n } = useTranslation();

  return (
    <ResumeSectionCard
      section="experiences"
      icon={Briefcase}
      entries={experiences}
      summarize={(experience) => ({
        title: experience.position,
        subtitle: experience.company,
        meta: formatPeriod(experience.startedOn, experience.endedOn, i18n.language, t('candidateProfile.resume.present')),
      })}
      renderForm={(experience, onDone) => <ExperienceForm experience={experience} onDone={onDone} />}
    />
  );
}

function ExperienceForm({ experience, onDone }: { experience: CandidateExperience | null; onDone: () => void }) {
  const { t } = useTranslation();
  const { save, isSaving } = useEntrySaver('experiences', experience?.id ?? null, onDone);

  const schema = useMemo(
    () =>
      z
        .object({
          company: z.string(),
          position: z.string(),
          startedOn: monthYearSchema,
          endedOn: monthYearSchema,
          isOngoing: z.boolean(),
        })
        .superRefine((values, ctx) => {
          addTextIssue(ctx, 'company', values.company, RESUME_TEXT_MAX_LENGTH, t);
          addTextIssue(ctx, 'position', values.position, RESUME_TEXT_MAX_LENGTH, t);
          addPeriodIssues(values, ctx, t);
        }),
    [t],
  );

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      company: experience?.company ?? '',
      position: experience?.position ?? '',
      startedOn: fromIsoMonth(experience?.startedOn ?? null),
      endedOn: fromIsoMonth(experience?.endedOn ?? null),
      isOngoing: experience ? experience.endedOn === null : false,
    },
  });
  const { register, handleSubmit, formState } = form;

  const onSubmit = handleSubmit(({ company, position, startedOn, endedOn, isOngoing }) =>
    save({
      company: cleanText(company),
      position: cleanText(position),
      startedOn: toIsoMonth(startedOn),
      endedOn: isOngoing ? null : toIsoMonth(endedOn),
    }),
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label={t('candidateProfile.experiences.position')} error={formState.errors.position?.message}>
          {({ id, describedById, invalid }) => (
            <Input
              id={id}
              maxLength={RESUME_TEXT_MAX_LENGTH}
              placeholder={t('candidateProfile.experiences.positionPlaceholder')}
              aria-describedby={describedById}
              invalid={invalid}
              {...register('position')}
            />
          )}
        </Field>

        <Field label={t('candidateProfile.experiences.company')} error={formState.errors.company?.message}>
          {({ id, describedById, invalid }) => (
            <Input
              id={id}
              maxLength={RESUME_TEXT_MAX_LENGTH}
              placeholder={t('candidateProfile.experiences.companyPlaceholder')}
              aria-describedby={describedById}
              invalid={invalid}
              {...register('company')}
            />
          )}
        </Field>

        <PeriodFields ongoingLabel={t('candidateProfile.experiences.ongoing')} />

        <ResumeFormActions onCancel={onDone} canSave={!isSaving && (experience === null || formState.isDirty)} />
      </form>
    </FormProvider>
  );
}
