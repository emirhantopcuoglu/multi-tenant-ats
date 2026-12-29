import { useMemo, useState, type ReactNode } from 'react';
import { useForm, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { BenefitPicker } from '@/components/BenefitPicker';
import { Button, Card, Field, Input, Select, Skeleton, Textarea, useToast } from '@/components/ui';
import { CareersPageLink } from '@/components/CareersPageLink';
import { isConcurrencyConflict, toApiError } from '@/lib/problemDetails';
import { SOCIAL_LINK_FIELDS, SOCIAL_PLATFORMS } from '@/lib/socialLinks';
import { COMPANY_SECTORS, EMPLOYEE_COUNT_RANGES } from '@/types/enums';
import type { CompanyProfile } from '../companyProfileApi';
import { CompanyLogoField } from './CompanyLogoField';
import {
  buildCompanyProfileSchema,
  serverFieldError,
  toFormValues,
  toRequest,
  type CompanyProfileFormValues,
} from '../companyProfileSchema';
import { useCompanyProfile, useUpdateCompanyProfile } from '../useCompanyProfile';

interface FieldsProps {
  register: UseFormRegister<CompanyProfileFormValues>;
  errors: FieldErrors<CompanyProfileFormValues>;
}

/* Loads /tenant/profile rather than the auth context, which is a login-time snapshot. */
export function CompanyTab() {
  const { t } = useTranslation();
  const profileQuery = useCompanyProfile();

  if (profileQuery.isLoading) {
    return (
      <Card className="max-w-2xl space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-full" />
      </Card>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <Card className="max-w-2xl">
        <p className="text-sm text-text-muted">{t('settings.company.loadError')}</p>
      </Card>
    );
  }

  return <CompanyProfileForm profile={profileQuery.data} />;
}

/* The form mounts only after the profile loads, because react-hook-form reads defaultValues once. */
function CompanyProfileForm({ profile }: { profile: CompanyProfile }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const update = useUpdateCompanyProfile();
  // Not read from props: a refetch must not let a stale form save over newer changes.
  const [version, setVersion] = useState(profile.version);

  const schema = useMemo(() => buildCompanyProfileSchema(t), [t]);
  const { register, handleSubmit, reset, setError, formState } = useForm<CompanyProfileFormValues>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(profile),
  });

  const onSubmit = handleSubmit((form) => {
    update.mutate(toRequest(form, version), {
      onSuccess: (saved) => {
        toast({ title: t('settings.company.saved'), tone: 'success' });
        setVersion(saved.version);
        reset(form);
      },
      onError: (error) => {
        const fieldError = serverFieldError(toApiError(error).code, t);
        if (fieldError) {
          setError(fieldError.field, { message: fieldError.message });
          return;
        }
        const message = isConcurrencyConflict(error) ? 'common.editConflict' : 'settings.company.saveError';
        toast({ title: t(message), tone: 'danger' });
      },
    });
  });

  return (
    <Card className="max-w-2xl">
      <form onSubmit={onSubmit} noValidate className="space-y-8">
        <FormSection title={t('settings.company.sectionGeneral')}>
          <CompanyLogoField profile={profile} version={version} onSaved={(saved) => setVersion(saved.version)} />
          <ReadonlyRow label={t('settings.company.name')} value={profile.companyName} />
          <ReadonlyRow label={t('settings.company.slug')} value={profile.slug} mono />
          <p className="text-xs text-text-muted">{t('settings.company.readonlyHint')}</p>
          <GeneralFields register={register} errors={formState.errors} />
        </FormSection>

        <FormSection title={t('settings.company.sectionFacts')}>
          <CompanyFactsFields register={register} errors={formState.errors} />
        </FormSection>

        <FormSection title={t('settings.company.sectionSocial')}>
          <SocialLinkFields register={register} errors={formState.errors} />
        </FormSection>

        <FormSection title={t('settings.company.benefits')}>
          <p className="text-sm text-text-muted">{t('settings.company.benefitsHint')}</p>
          <BenefitPicker registration={register('benefits')} label={t('settings.company.benefits')} />
        </FormSection>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-divider pt-4">
          <CareersPageLink slug={profile.slug} />
          <Button type="submit" disabled={!formState.isDirty || update.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function GeneralFields({ register, errors }: FieldsProps) {
  const { t } = useTranslation();

  return (
    <>
      <Field label={t('settings.company.description')} error={errors.description?.message}>
        {({ id, describedById, invalid }) => (
          <Textarea
            id={id}
            rows={5}
            aria-describedby={describedById}
            invalid={invalid}
            placeholder={t('settings.company.descriptionPlaceholder')}
            {...register('description')}
          />
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('settings.company.website')} error={errors.website?.message}>
          {({ id, describedById, invalid }) => (
            <Input
              id={id}
              type="url"
              inputMode="url"
              aria-describedby={describedById}
              invalid={invalid}
              placeholder="https://example.com"
              {...register('website')}
            />
          )}
        </Field>

        <Field label={t('settings.company.location')} error={errors.location?.message}>
          {({ id, describedById, invalid }) => (
            <Input
              id={id}
              aria-describedby={describedById}
              invalid={invalid}
              placeholder={t('settings.company.locationPlaceholder')}
              {...register('location')}
            />
          )}
        </Field>
      </div>
    </>
  );
}

function CompanyFactsFields({ register, errors }: FieldsProps) {
  const { t } = useTranslation();

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label={t('settings.company.sector')}>
          {({ id }) => (
            <Select id={id} {...register('sector')}>
              <option value="">{t('settings.company.notSelected')}</option>
              {COMPANY_SECTORS.map((sector) => (
                <option key={sector} value={sector}>
                  {t(`companySector.${sector}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <Field label={t('settings.company.employeeCount')}>
        {({ id }) => (
          <Select id={id} {...register('employeeCount')}>
            <option value="">{t('settings.company.notSelected')}</option>
            {EMPLOYEE_COUNT_RANGES.map((range) => (
              <option key={range} value={range}>
                {t(`employeeCountRange.${range}`)}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <Field label={t('settings.company.foundedYear')} error={errors.foundedYear?.message}>
        {({ id, describedById, invalid }) => (
          <Input
            id={id}
            inputMode="numeric"
            maxLength={4}
            aria-describedby={describedById}
            invalid={invalid}
            placeholder={t('settings.company.foundedYearPlaceholder')}
            {...register('foundedYear')}
          />
        )}
      </Field>
    </div>
  );
}

function SocialLinkFields({ register, errors }: FieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {SOCIAL_LINK_FIELDS.map((field) => (
        <Field key={field} label={SOCIAL_PLATFORMS[field].name} error={errors[field]?.message}>
          {({ id, describedById, invalid }) => (
            <Input
              id={id}
              type="url"
              inputMode="url"
              aria-describedby={describedById}
              invalid={invalid}
              placeholder={SOCIAL_PLATFORMS[field].placeholder}
              {...register(field)}
            />
          )}
        </Field>
      ))}
    </div>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-base font-semibold tracking-tight text-text">{title}</h2>
      {children}
    </section>
  );
}

function ReadonlyRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="space-y-1">
      <span className="block text-sm font-medium text-text">{label}</span>
      <p className={mono ? 'font-mono text-sm text-text-muted' : 'text-sm text-text-muted'}>{value}</p>
    </div>
  );
}
