import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Field, Input, Select } from '@/components/ui';
import { cn } from '@/lib/cn';
import { countryLabel } from '@/lib/placeLabel';
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORK_ARRANGEMENTS } from '@/types/enums';
import { CITIES_BY_COUNTRY, COUNTRIES } from '@/types/location';
import { countFilters, JOB_SEARCH_PARAMS, type JobSearch } from '../jobSearch';
import { CityPicker } from './CityPicker';

const cellClasses = 'min-w-0 border-b border-border md:border-r';
const insetFocus = 'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent';

interface SearchInputProps {
  name: string;
  label: string;
  placeholder: string;
  value: string;
}

/* The typed text is only applied on submit, but the box still follows the address (back button, clear). */
function SearchInput({ name, label, placeholder, value }: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (inputRef.current) inputRef.current.value = value;
  }, [value]);

  return (
    <Field label={label} isFlush>
      {({ id }) => <Input ref={inputRef} id={id} name={name} type="search" defaultValue={value} placeholder={placeholder} />}
    </Field>
  );
}

interface ChoiceSelectProps {
  name: string;
  label: string;
  value: string;
  choices: { value: string; label: string }[];
  allLabel?: string;
}

function ChoiceSelect({ name, label, value, choices, allLabel }: ChoiceSelectProps) {
  const { t } = useTranslation();

  return (
    <Field label={label} isFlush>
      {({ id }) => (
        <Select id={id} name={name} value={value} onChange={(event) => event.target.form?.requestSubmit()}>
          <option value="">{allLabel ?? t('public.marketplace.all')}</option>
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

interface JobSearchFormProps {
  jobSearch: JobSearch;
  onSubmit: (form: FormData) => void;
}

/* Choosing from a list submits the whole form, so text typed but not searched yet isn't lost.
   On phones everything but the first box is behind "Filters". */
export function JobSearchForm({ jobSearch, onSubmit }: JobSearchFormProps) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);

  const { search, ...filters } = jobSearch;
  const filterCount = countFilters(jobSearch);
  const filterCellClasses = cn(cellClasses, 'max-md:order-2 max-md:col-span-2', !isExpanded && 'max-md:hidden');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }

  function handleCitiesChange(cities: string[]) {
    const form = new FormData(formRef.current ?? undefined);
    form.delete(JOB_SEARCH_PARAMS.cities);
    for (const city of cities) form.append(JOB_SEARCH_PARAMS.cities, city);
    onSubmit(form);
  }

  return (
    <form ref={formRef} role="search" onSubmit={handleSubmit} className="max-md:grid max-md:grid-cols-[1fr_auto]">
      <div className="max-md:contents md:grid md:grid-cols-[2fr_1fr_1fr_auto]">
        <div className={cellClasses}>
          <SearchInput
            name={JOB_SEARCH_PARAMS.search}
            label={t('public.marketplace.search')}
            placeholder={t('public.marketplace.all')}
            value={search}
          />
        </div>
        <div className={filterCellClasses}>
          <ChoiceSelect
            name={JOB_SEARCH_PARAMS.country}
            label={t('public.marketplace.filterCountry')}
            value={filters.country}
            choices={COUNTRIES.map((country) => ({ value: country, label: countryLabel(country, t) }))}
            allLabel={t('public.marketplace.allCountries')}
          />
        </div>
        <div className={filterCellClasses}>
          <Field label={t('public.marketplace.filterCity')} isFlush>
            {({ id, labelId }) => (
              <CityPicker
                id={id}
                labelId={labelId}
                cities={filters.country ? CITIES_BY_COUNTRY[filters.country] : []}
                selected={filters.cities}
                onChange={handleCitiesChange}
              />
            )}
          </Field>
          {/* The picker isn't a form control, so these carry its cities when the form is submitted. */}
          {filters.cities.map((city) => (
            <input key={city} type="hidden" name={JOB_SEARCH_PARAMS.cities} value={city} />
          ))}
        </div>
        <button
          type="submit"
          className={cn(
            'cursor-pointer border-b border-border bg-highlight px-5.5 text-lg font-bold text-highlight-fg transition hover:brightness-105 lg:px-11',
            insetFocus,
          )}
        >
          {t('public.marketplace.searchBtn')}
        </button>
      </div>

      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(!isExpanded)}
        className={cn(
          'order-1 col-span-2 flex items-center justify-between border-b border-border px-4 py-3 text-sm font-semibold md:hidden',
          insetFocus,
        )}
      >
        {filterCount > 0
          ? t('public.marketplace.filtersWithCount', { count: filterCount })
          : t('public.marketplace.filters')}
        <ChevronDown size={18} aria-hidden="true" className={cn('transition-transform', isExpanded && 'rotate-180')} />
      </button>

      <div className="max-md:contents md:-mr-px md:grid md:grid-cols-3">
        <div className={filterCellClasses}>
          <ChoiceSelect
            name={JOB_SEARCH_PARAMS.workArrangement}
            label={t('public.marketplace.filterWorkArrangement')}
            value={filters.workArrangement}
            choices={WORK_ARRANGEMENTS.map((value) => ({ value, label: t(`workArrangement.${value}`) }))}
          />
        </div>
        <div className={filterCellClasses}>
          <ChoiceSelect
            name={JOB_SEARCH_PARAMS.employmentType}
            label={t('public.marketplace.filterType')}
            value={filters.employmentType}
            choices={EMPLOYMENT_TYPES.map((value) => ({ value, label: t(`employmentType.${value}`) }))}
          />
        </div>
        <div className={filterCellClasses}>
          <ChoiceSelect
            name={JOB_SEARCH_PARAMS.experienceLevel}
            label={t('public.marketplace.filterLevel')}
            value={filters.experienceLevel}
            choices={EXPERIENCE_LEVELS.map((value) => ({ value, label: t(`experienceLevel.${value}`) }))}
          />
        </div>
      </div>
    </form>
  );
}
