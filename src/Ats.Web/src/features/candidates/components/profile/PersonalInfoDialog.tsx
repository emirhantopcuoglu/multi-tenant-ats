import { useId, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button, Field, FieldGroup, FieldRow, Input, Modal, ModalActions, Select, useToast } from '@/components/ui';
import { countryLabel } from '@/lib/placeLabel';
import { CITIES_BY_COUNTRY, COUNTRIES, type Country } from '@/types/location';
import { DRIVING_LICENSE_CLASSES, MILITARY_STATUSES } from '@/types/enums';
import { useUpdateCandidateProfile } from '../../useCandidateProfile';
import type { CandidateProfile } from '../../candidateProfileApi';
import { PhoneInput } from '../PhoneInput';
import { DrivingLicenseSelect } from './DrivingLicenseSelect';

const NAME_MAX_LENGTH = 100;

/* The masked input handles characters and the maximum; only the minimum is left to check. */
const PHONE_MIN_DIGITS = 7;

const MINIMUM_AGE_YEARS = 15;
const MAXIMUM_AGE_YEARS = 100;

/* yyyy-MM-dd strings sort chronologically, so string comparison works. */
function isoDateYearsAgo(years: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date.toISOString().slice(0, 10);
}

interface PersonalInfoDialogProps {
  profile: CandidateProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PersonalInfoDialog({ profile, open, onOpenChange }: PersonalInfoDialogProps) {
  const { t } = useTranslation();

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('candidateProfile.personal.dialogTitle')}
    >
      {/* Mounted only while open, so every opening starts from the saved profile. */}
      <PersonalInfoForm profile={profile} onDone={() => onOpenChange(false)} />
    </Modal>
  );
}

function PersonalInfoForm({ profile, onDone }: { profile: CandidateProfile; onDone: () => void }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const update = useUpdateCandidateProfile();
  const formId = useId();

  const latestAllowedBirthDate = isoDateYearsAgo(MINIMUM_AGE_YEARS);
  const earliestAllowedBirthDate = isoDateYearsAgo(MAXIMUM_AGE_YEARS);

  const schema = useMemo(
    () =>
      z
        .object({
          firstName: z
            .string()
            .trim()
            .min(1, t('validation.required'))
            .max(NAME_MAX_LENGTH, t('validation.maxLength', { count: NAME_MAX_LENGTH })),
          lastName: z
            .string()
            .trim()
            .min(1, t('validation.required'))
            .max(NAME_MAX_LENGTH, t('validation.maxLength', { count: NAME_MAX_LENGTH })),
          phoneNumber: z.string(),
          country: z.string(),
          city: z.string(),
          birthDate: z.string(),
          militaryStatus: z.union([z.literal(''), z.enum(MILITARY_STATUSES)]),
          drivingLicenses: z.array(z.enum(DRIVING_LICENSE_CLASSES)),
        })
        .superRefine((values, ctx) => {
          const phoneDigits = values.phoneNumber.replace(/\D/g, '');
          if (phoneDigits.length > 0 && phoneDigits.length < PHONE_MIN_DIGITS) {
            ctx.addIssue({
              code: 'custom',
              path: ['phoneNumber'],
              message: t('candidateProfile.personal.phoneInvalid'),
            });
          }
          if (values.country && !values.city) {
            ctx.addIssue({ code: 'custom', path: ['city'], message: t('validation.required') });
          }
          if (values.birthDate && values.birthDate > latestAllowedBirthDate) {
            ctx.addIssue({
              code: 'custom',
              path: ['birthDate'],
              message: t('candidateProfile.personal.birthDateTooYoung', { age: MINIMUM_AGE_YEARS }),
            });
          }
          if (values.birthDate && values.birthDate < earliestAllowedBirthDate) {
            ctx.addIssue({
              code: 'custom',
              path: ['birthDate'],
              message: t('candidateProfile.personal.birthDateInvalid'),
            });
          }
        }),
    [t, latestAllowedBirthDate, earliestAllowedBirthDate],
  );
  type PersonalInfoValues = z.infer<typeof schema>;

  const { register, control, handleSubmit, watch, setValue, formState } = useForm<PersonalInfoValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: profile.firstName,
      lastName: profile.lastName,
      phoneNumber: profile.phoneNumber ?? '',
      country: profile.country ?? '',
      city: profile.city ?? '',
      birthDate: profile.birthDate ?? '',
      militaryStatus: profile.militaryStatus ?? '',
      drivingLicenses: profile.drivingLicenses,
    },
  });

  /* Cities depend on the country; changing the country clears the city. */
  const selectedCountry = watch('country');
  const availableCities = selectedCountry
    ? (CITIES_BY_COUNTRY[selectedCountry as Country] ?? [])
    : [];

  const onSubmit = handleSubmit((form) => {
    update.mutate(
      {
        firstName: form.firstName,
        lastName: form.lastName,
        phoneNumber: form.phoneNumber.trim() || null,
        country: form.country || null,
        city: form.country ? form.city || null : null,
        birthDate: form.birthDate || null,
        militaryStatus: form.militaryStatus || null,
        drivingLicenses: form.drivingLicenses,
      },
      {
        onSuccess: () => {
          toast({ title: t('candidateProfile.personal.saved'), tone: 'success' });
          onDone();
        },
        onError: () => {
          toast({ title: t('candidateProfile.personal.saveError'), tone: 'danger' });
        },
      },
    );
  });

  return (
    <form id={formId} onSubmit={onSubmit} noValidate className="space-y-5">
      <FieldGroup>
        <FieldRow isStackedOnPhones>
          <Field label={t('candidateProfile.personal.firstName')} error={formState.errors.firstName?.message}>
            {({ id, describedById, invalid }) => (
              <Input id={id} aria-describedby={describedById} invalid={invalid} {...register('firstName')} />
            )}
          </Field>
          <Field label={t('candidateProfile.personal.lastName')} error={formState.errors.lastName?.message}>
            {({ id, describedById, invalid }) => (
              <Input id={id} aria-describedby={describedById} invalid={invalid} {...register('lastName')} />
            )}
          </Field>
        </FieldRow>
        {/* Controller, because a controlled masked input can't use register(). */}
        <Field label={t('candidateProfile.personal.phone')} error={formState.errors.phoneNumber?.message}>
          {({ id, describedById, invalid }) => (
            <Controller
              control={control}
              name="phoneNumber"
              render={({ field }) => (
                <PhoneInput
                  id={id}
                  value={field.value}
                  onChange={field.onChange}
                  describedById={describedById}
                  invalid={invalid}
                />
              )}
            />
          )}
        </Field>
        <FieldRow isStackedOnPhones>
          <Field label={t('candidateProfile.personal.birthDate')} error={formState.errors.birthDate?.message}>
            {({ id, describedById, invalid }) => (
              <Input
                id={id}
                type="date"
                min={earliestAllowedBirthDate}
                max={latestAllowedBirthDate}
                aria-describedby={describedById}
                invalid={invalid}
                {...register('birthDate')}
              />
            )}
          </Field>
          <Field label={t('candidateProfile.personal.drivingLicenses')}>
            {({ id, labelId }) => (
              <Controller
                control={control}
                name="drivingLicenses"
                render={({ field }) => (
                  <DrivingLicenseSelect id={id} labelId={labelId} value={field.value} onChange={field.onChange} />
                )}
              />
            )}
          </Field>
        </FieldRow>
        <FieldRow isStackedOnPhones>
          <Field label={t('candidateProfile.personal.country')} error={formState.errors.country?.message}>
            {({ id, describedById, invalid }) => (
              <Select
                id={id}
                aria-describedby={describedById}
                invalid={invalid}
                {...register('country', { onChange: () => setValue('city', '') })}
              >
                <option value="">{t('candidateProfile.personal.countryPlaceholder')}</option>
                {COUNTRIES.map((value) => (
                  <option key={value} value={value}>
                    {countryLabel(value, t)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t('candidateProfile.personal.city')} error={formState.errors.city?.message}>
            {({ id, describedById, invalid }) => (
              <Select
                id={id}
                aria-describedby={describedById}
                invalid={invalid}
                disabled={!selectedCountry}
                {...register('city')}
              >
                <option value="">{t('candidateProfile.personal.cityPlaceholder')}</option>
                {availableCities.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </FieldRow>
        <Field label={t('candidateProfile.personal.militaryStatus')}>
          {({ id }) => (
            <Select id={id} {...register('militaryStatus')}>
              <option value="">{t('candidateProfile.personal.notSelected')}</option>
              {MILITARY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(`militaryStatus.${status}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </FieldGroup>

      <ModalActions>
        <Button variant="secondary" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={!formState.isDirty || update.isPending}>
          {t('common.save')}
        </Button>
      </ModalActions>
    </form>
  );
}
