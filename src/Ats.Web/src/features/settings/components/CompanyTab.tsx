import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { BenefitPicker } from '@/components/BenefitPicker';
import { ListError } from '@/components/ListStates';
import { SheetSection } from '@/components/layout/SheetSection';
import { Skeleton, useToast } from '@/components/ui';
import { isConcurrencyConflict, toApiError } from '@/lib/problemDetails';
import type { CompanyProfile } from '../companyProfileApi';
import {
  buildCompanyProfileSchema,
  serverFieldError,
  toFormValues,
  toRequest,
  type CompanyProfileFormValues,
} from '../companyProfileSchema';
import { useCompanyProfile, useUpdateCompanyProfile } from '../useCompanyProfile';
import { CompanyFactsFields, GeneralFields, SocialLinkFields } from './CompanyFields';
import { CompanyLogoField } from './CompanyLogoField';

interface CompanyTabProps {
  /* For the save button, which is outside the form. */
  formId: string;
}

/* Loads /tenant/profile rather than the auth context, which is a login-time snapshot. */
export function CompanyTab({ formId }: CompanyTabProps) {
  const { t } = useTranslation();
  const { data: profile, isLoading, refetch } = useCompanyProfile();

  if (isLoading) {
    return (
      <div className="sheet-padding py-5 md:py-7">
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }
  if (!profile) return <ListError title={t('settings.company.loadError')} onRetry={() => void refetch()} />;

  return <CompanyProfileForm formId={formId} profile={profile} />;
}

/* The form mounts only after the profile loads, because react-hook-form reads defaultValues once. */
function CompanyProfileForm({ formId, profile }: CompanyTabProps & { profile: CompanyProfile }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const update = useUpdateCompanyProfile();
  // Not read from props: a refetch must not let a stale form save over newer changes.
  const [version, setVersion] = useState(profile.version);

  const schema = useMemo(() => buildCompanyProfileSchema(t), [t]);
  const { register, handleSubmit, setError, formState } = useForm<CompanyProfileFormValues>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(profile),
  });
  const fieldsProps = { register, errors: formState.errors };

  const onSubmit = handleSubmit((form) => {
    update.mutate(toRequest(form, version), {
      onSuccess: (saved) => {
        toast({ title: t('settings.company.saved'), tone: 'success' });
        setVersion(saved.version);
      },
      onError: (error) => {
        const fieldError = serverFieldError(toApiError(error).code, t);
        if (fieldError) {
          setError(fieldError.field, { message: fieldError.message }, { shouldFocus: true });
          return;
        }
        const message = isConcurrencyConflict(error) ? 'common.editConflict' : 'settings.company.saveError';
        toast({ title: t(message), tone: 'danger' });
      },
    });
  });

  return (
    <form id={formId} onSubmit={onSubmit} noValidate>
      <SheetSection title={t('settings.company.logo.label')} description={t('settings.company.logo.hint')}>
        <CompanyLogoField profile={profile} version={version} onSaved={(saved) => setVersion(saved.version)} />
      </SheetSection>
      <SheetSection title={t('settings.company.general')} description={t('settings.company.generalHint')}>
        <GeneralFields profile={profile} {...fieldsProps} />
      </SheetSection>
      <SheetSection title={t('settings.company.facts')} description={t('settings.company.factsHint')}>
        <CompanyFactsFields {...fieldsProps} />
      </SheetSection>
      <SheetSection title={t('settings.company.social')} description={t('settings.company.socialHint')}>
        <SocialLinkFields {...fieldsProps} />
      </SheetSection>
      <SheetSection title={t('settings.company.benefits')} description={t('settings.company.benefitsHint')}>
        <BenefitPicker registration={register('benefits')} label={t('settings.company.benefits')} />
      </SheetSection>
    </form>
  );
}
