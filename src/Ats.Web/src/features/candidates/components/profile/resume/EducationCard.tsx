import { useMemo } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Field, Input, Select } from '@/components/ui';
import { EDUCATION_LEVELS } from '@/types/enums';
import type { CandidateEducation } from '../../../resumeApi';
import { formatPeriod } from '../../../resumeFormat';
import {
  addPeriodIssues,
  addTextIssue,
  cleanText,
  fromIsoMonth,
  monthYearSchema,
  RESUME_TEXT_MAX_LENGTH,
  SCHOOL_MAX_LENGTH,
  toIsoMonth,
} from '../../../resumeRules';
import { PeriodFields } from './PeriodFields';
import { ResumeFormActions, ResumeSectionCard } from './ResumeSectionCard';
import { useEntrySaver } from './useEntrySaver';

export function EducationCard({ educations }: { educations: CandidateEducation[] }) {
  const { t, i18n } = useTranslation();

  return (
    <ResumeSectionCard
      section="educations"
      icon={GraduationCap}
      entries={educations}
      summarize={(education) => ({
        title: education.school,
        subtitle: [t(`educationLevel.${education.level}`), education.department].filter(Boolean).join(' · '),
        meta: formatPeriod(education.startedOn, education.endedOn, i18n.language, t('candidateProfile.resume.present')),
      })}
      renderForm={(education, onDone) => <EducationForm education={education} onDone={onDone} />}
    />
  );
}

function EducationForm({ education, onDone }: { education: CandidateEducation | null; onDone: () => void }) {
  const { t } = useTranslation();
  const { save, isSaving } = useEntrySaver('educations', education?.id ?? null, onDone);

  /* High school has no department, so the field is hidden and not checked for it. */
  const schema = useMemo(
    () =>
      z
        .object({
          level: z.union([z.literal(''), z.enum(EDUCATION_LEVELS)]),
          school: z.string(),
          department: z.string(),
          startedOn: monthYearSchema,
          endedOn: monthYearSchema,
          isOngoing: z.boolean(),
        })
        .superRefine((values, ctx) => {
          if (values.level === '') ctx.addIssue({ code: 'custom', path: ['level'], message: t('validation.required') });
          addTextIssue(ctx, 'school', values.school, SCHOOL_MAX_LENGTH, t);
          if (values.level !== 'HighSchool') {
            addTextIssue(ctx, 'department', values.department, RESUME_TEXT_MAX_LENGTH, t);
          }
          addPeriodIssues(values, ctx, t);
        }),
    [t],
  );

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      level: education?.level ?? '',
      school: education?.school ?? '',
      department: education?.department ?? '',
      startedOn: fromIsoMonth(education?.startedOn ?? null),
      endedOn: fromIsoMonth(education?.endedOn ?? null),
      isOngoing: education ? education.endedOn === null : false,
    },
  });
  const { register, control, handleSubmit, formState } = form;
  const isHighSchool = useWatch({ control, name: 'level' }) === 'HighSchool';

  const onSubmit = handleSubmit(({ level, school, department, startedOn, endedOn, isOngoing }) => {
    if (level === '') return;
    save({
      level,
      school: cleanText(school),
      department: level === 'HighSchool' ? null : cleanText(department),
      startedOn: toIsoMonth(startedOn),
      endedOn: isOngoing ? null : toIsoMonth(endedOn),
    });
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label={t('candidateProfile.educations.level')} error={formState.errors.level?.message}>
          {({ id, describedById, invalid }) => (
            <Select id={id} aria-describedby={describedById} invalid={invalid} {...register('level')}>
              <option value="">{t('candidateProfile.resume.select')}</option>
              {EDUCATION_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {t(`educationLevel.${level}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label={t('candidateProfile.educations.school')} error={formState.errors.school?.message}>
          {({ id, describedById, invalid }) => (
            <Input
              id={id}
              maxLength={SCHOOL_MAX_LENGTH}
              placeholder={t('candidateProfile.educations.schoolPlaceholder')}
              aria-describedby={describedById}
              invalid={invalid}
              {...register('school')}
            />
          )}
        </Field>

        {!isHighSchool && (
          <Field label={t('candidateProfile.educations.department')} error={formState.errors.department?.message}>
            {({ id, describedById, invalid }) => (
              <Input
                id={id}
                maxLength={RESUME_TEXT_MAX_LENGTH}
                placeholder={t('candidateProfile.educations.departmentPlaceholder')}
                aria-describedby={describedById}
                invalid={invalid}
                {...register('department')}
              />
            )}
          </Field>
        )}

        <PeriodFields ongoingLabel={t('candidateProfile.educations.ongoing')} />

        <ResumeFormActions onCancel={onDone} canSave={!isSaving && (education === null || formState.isDirty)} />
      </form>
    </FormProvider>
  );
}
