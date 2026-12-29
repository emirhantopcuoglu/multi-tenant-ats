import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field, FieldGroup, FieldRow, Input, Select, Textarea } from '@/components/ui';
import { SOCIAL_LINK_FIELDS, SOCIAL_PLATFORMS } from '@/lib/socialLinks';
import { COMPANY_SECTORS, EMPLOYEE_COUNT_RANGES } from '@/types/enums';
import type { CompanyProfile } from '../companyProfileApi';
import type { CompanyProfileFormValues } from '../companyProfileSchema';

interface FieldsProps {
  register: UseFormRegister<CompanyProfileFormValues>;
  errors: FieldErrors<CompanyProfileFormValues>;
}

export function GeneralFields({ profile, register, errors }: FieldsProps & { profile: CompanyProfile }) {
  const { t } = useTranslation();

  return (
    <FieldGroup>
      <FieldRow isStackedOnPhones>
        <ReadOnlyField label={t('settings.company.name')} value={profile.companyName} />
        <ReadOnlyField label={t('settings.company.slug')} value={profile.slug} />
      </FieldRow>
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
      <FieldRow isStackedOnPhones>
        <Field label={t('settings.company.website')} error={errors.website?.message}>
          {({ id, describedById, invalid }) => (
            <Input
              id={id}
              type="url"
              inputMode="url"
              aria-describedby={describedById}
              invalid={invalid}
              placeholder="https://"
              {...register('website')}
            />
          )}
        </Field>
        <Field label={t('settings.company.location')} error={errors.location?.message}>
          {({ id, describedById, invalid }) => (
            <Input id={id} aria-describedby={describedById} invalid={invalid} {...register('location')} />
          )}
        </Field>
      </FieldRow>
    </FieldGroup>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <Field label={label}>
      {({ id }) => <Input id={id} readOnly value={value} className="text-text-muted!" />}
    </Field>
  );
}

export function CompanyFactsFields({ register, errors }: FieldsProps) {
  const { t } = useTranslation();

  return (
    <FieldGroup>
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
      <FieldRow>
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
              {...register('foundedYear')}
            />
          )}
        </Field>
      </FieldRow>
    </FieldGroup>
  );
}

export function SocialLinkFields({ register, errors }: FieldsProps) {
  return (
    <FieldGroup>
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
    </FieldGroup>
  );
}
