import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Field, Input, Select } from '@/components/ui';
import { cn } from '@/lib/cn';
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORK_ARRANGEMENTS } from '@/types/enums';
import { JOB_SEARCH_PARAMS, type JobSearch } from '../jobSearch';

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
}

function ChoiceSelect({ name, label, value, choices }: ChoiceSelectProps) {
  const { t } = useTranslation();

  return (
    <Field label={label} isFlush>
      {({ id }) => (
        <Select id={id} name={name} value={value} onChange={(event) => event.target.form?.requestSubmit()}>
          <option value="">{t('public.marketplace.all')}</option>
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

  const { search, ...filters } = jobSearch;
  const filterCount = Object.values(filters).filter(Boolean).length;
  const filterCellClasses = cn(cellClasses, 'max-md:order-2 max-md:col-span-2', !isExpanded && 'max-md:hidden');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="max-md:grid max-md:grid-cols-[1fr_auto]">
      <div className="max-md:contents md:grid md:grid-cols-[2fr_1fr_auto]">
        <div className={cellClasses}>
          <SearchInput
            name={JOB_SEARCH_PARAMS.search}
            label={t('public.marketplace.search')}
            placeholder={t('public.marketplace.all')}
            value={search}
          />
        </div>
        <div className={filterCellClasses}>
          <SearchInput
            name={JOB_SEARCH_PARAMS.location}
            label={t('public.marketplace.filterLocation')}
            placeholder={t('public.marketplace.allCities')}
            value={filters.location}
          />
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
