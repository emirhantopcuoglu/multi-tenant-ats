import { Controller, useWatch, type UseFormRegisterReturn, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field, FieldGroup, FieldRow, Input, Select } from '@/components/ui';
import { countryLabel } from '@/lib/placeLabel';
import { CURRENCIES, EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORK_ARRANGEMENTS } from '@/types/enums';
import { CITIES_BY_COUNTRY, COUNTRIES } from '@/types/location';
import type { JobFormValues } from '../jobFormSchema';
import { MarkdownField } from './MarkdownField';

interface FieldsProps {
  form: UseFormReturn<JobFormValues>;
}

interface TextFieldProps {
  label: string;
  error?: string;
  type?: 'text' | 'number';
  registration: UseFormRegisterReturn;
}

function TextField({ label, error, type = 'text', registration }: TextFieldProps) {
  return (
    <Field label={label} error={error}>
      {({ id, describedById, invalid }) => (
        <Input id={id} type={type} aria-describedby={describedById} invalid={invalid} {...registration} />
      )}
    </Field>
  );
}

interface ChoiceFieldProps {
  label: string;
  error?: string;
  /* Shown as an empty first option. */
  placeholder?: string;
  choices: { value: string; label: string }[];
  registration: UseFormRegisterReturn;
  isDisabled?: boolean;
}

function ChoiceField({ label, error, placeholder, choices, registration, isDisabled }: ChoiceFieldProps) {
  return (
    <Field label={label} error={error}>
      {({ id, describedById, invalid }) => (
        // Not register's own `disabled`, which would also drop the value from the form.
        <Select id={id} aria-describedby={describedById} invalid={invalid} {...registration} disabled={isDisabled}>
          {placeholder && <option value="">{placeholder}</option>}
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

const asChoices = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

export function PostingFields({ form }: FieldsProps) {
  const { t } = useTranslation();
  const { control, register, formState } = form;
  const { errors } = formState;

  return (
    <FieldGroup>
      <TextField label={t('jobForm.title')} error={errors.title?.message} registration={register('title')} />
      <Controller
        control={control}
        name="description"
        render={({ field }) => (
          <MarkdownField
            ref={field.ref}
            label={t('jobForm.description')}
            placeholder={t('jobForm.descriptionPlaceholder')}
            value={field.value}
            onChange={field.onChange}
            error={errors.description?.message}
          />
        )}
      />
      <TextField
        label={t('jobForm.department')}
        error={errors.department?.message}
        registration={register('department')}
      />
    </FieldGroup>
  );
}

export function ConditionFields({ form }: FieldsProps) {
  const { t } = useTranslation();
  const { control, register, setValue, formState } = form;
  const { errors } = formState;
  const country = useWatch({ control, name: 'country' });

  return (
    <FieldGroup>
      <FieldRow isStackedOnPhones>
        <ChoiceField
          label={t('jobForm.country')}
          error={errors.country?.message}
          placeholder={t('jobForm.countryPlaceholder')}
          choices={COUNTRIES.map((value) => ({ value, label: countryLabel(value, t) }))}
          // The cities depend on the country.
          registration={register('country', { onChange: () => setValue('city', '') })}
        />
        <ChoiceField
          label={t('jobForm.city')}
          error={errors.city?.message}
          placeholder={t(country ? 'jobForm.cityPlaceholder' : 'jobForm.selectCountryFirst')}
          choices={asChoices(country ? CITIES_BY_COUNTRY[country] : [])}
          registration={register('city')}
          isDisabled={!country}
        />
      </FieldRow>
      <FieldRow isStackedOnPhones>
        <ChoiceField
          label={t('jobForm.workArrangement')}
          choices={WORK_ARRANGEMENTS.map((value) => ({ value, label: t(`workArrangement.${value}`) }))}
          registration={register('workArrangement')}
        />
        <ChoiceField
          label={t('jobForm.employmentType')}
          choices={EMPLOYMENT_TYPES.map((value) => ({ value, label: t(`employmentType.${value}`) }))}
          registration={register('employmentType')}
        />
      </FieldRow>
      <ChoiceField
        label={t('jobForm.experienceLevel')}
        choices={EXPERIENCE_LEVELS.map((value) => ({ value, label: t(`experienceLevel.${value}`) }))}
        registration={register('experienceLevel')}
      />
    </FieldGroup>
  );
}

export function SalaryFields({ form }: FieldsProps) {
  const { t } = useTranslation();
  const { register, formState } = form;
  const { errors } = formState;

  return (
    <FieldGroup>
      <FieldRow>
        <TextField
          label={t('jobForm.salaryMin')}
          type="number"
          error={errors.salaryMin?.message}
          registration={register('salaryMin')}
        />
        <TextField
          label={t('jobForm.salaryMax')}
          type="number"
          error={errors.salaryMax?.message}
          registration={register('salaryMax')}
        />
      </FieldRow>
      <ChoiceField
        label={t('jobForm.currency')}
        error={errors.salaryCurrency?.message}
        placeholder={t('jobForm.currencyPlaceholder')}
        choices={asChoices(CURRENCIES)}
        registration={register('salaryCurrency')}
      />
    </FieldGroup>
  );
}
