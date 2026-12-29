import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { BenefitPicker } from '@/components/BenefitPicker';
import { PanelPage } from '@/components/layout/PanelPage';
import { SheetSection } from '@/components/layout/SheetSection';
import { Button } from '@/components/ui';
import { buildJobSchema, type JobFormValues } from '../jobFormSchema';
import { ConditionFields, PostingFields, SalaryFields } from './JobFormFields';

interface JobFormProps {
  title: string;
  defaultValues: JobFormValues;
  /* Not published yet, so it can be saved as a draft or published. */
  isDraft: boolean;
  submitting: boolean;
  onSubmit: (values: JobFormValues, publish: boolean) => void;
}

/* Both buttons use one handleSubmit; Publish also requires a description. */
export function JobForm({ title, defaultValues, isDraft, submitting, onSubmit }: JobFormProps) {
  const { t } = useTranslation();
  const schema = useMemo(() => buildJobSchema(t), [t]);
  const form = useForm<JobFormValues>({ resolver: zodResolver(schema), defaultValues });

  const submit = (publish: boolean) =>
    form.handleSubmit((values) => {
      if (publish && !values.description.trim()) {
        const message = t('jobForm.descriptionRequiredToPublish');
        form.setError('description', { message }, { shouldFocus: true });
        return;
      }
      onSubmit(values, publish);
    });

  return (
    <PanelPage
      title={title}
      back={{ to: '/jobs', label: t('nav.jobs') }}
      isActionSticky
      action={
        <>
          <Button variant={isDraft ? 'secondary' : 'primary'} onClick={submit(false)} disabled={submitting}>
            {t(isDraft ? 'jobForm.saveDraft' : 'jobForm.saveChanges')}
          </Button>
          {isDraft && (
            <Button onClick={submit(true)} disabled={submitting}>
              {t('jobForm.publish')}
            </Button>
          )}
        </>
      }
    >
      <SheetSection title={t('jobForm.sections.posting')} description={t('jobForm.sections.postingHint')}>
        <PostingFields form={form} />
      </SheetSection>
      <SheetSection title={t('jobForm.sections.conditions')} description={t('jobForm.sections.conditionsHint')}>
        <ConditionFields form={form} />
      </SheetSection>
      <SheetSection title={t('jobForm.sections.salary')} description={t('jobForm.sections.salaryHint')}>
        <SalaryFields form={form} />
      </SheetSection>
      <SheetSection title={t('jobForm.sections.benefits')} description={t('jobForm.sections.benefitsHint')}>
        <BenefitPicker registration={form.register('benefits')} label={t('jobForm.sections.benefits')} />
      </SheetSection>
    </PanelPage>
  );
}
