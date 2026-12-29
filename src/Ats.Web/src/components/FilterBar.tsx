import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Field, Input, Select } from '@/components/ui';
import { cn } from '@/lib/cn';

interface FilterBarProps {
  /* Always in view: a SearchCell, or the most used filter. */
  lead: ReactNode;
  activeFilterCount: number;
  /* Shows the filters on phones from the start. */
  startsExpanded?: boolean;
  /* FilterSelect cells. */
  children: ReactNode;
}

/* The filters over a list, in one row. On phones all but the first are behind a button. */
export function FilterBar({ lead, activeFilterCount, startsExpanded = false, children }: FilterBarProps) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(startsExpanded);

  return (
    <div role="search" className="grid grid-cols-[1fr_auto] border-b border-border md:flex">
      {lead}
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 border-l border-border px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent md:hidden"
      >
        {activeFilterCount > 0
          ? t('common.filters.toggleWithCount', { count: activeFilterCount })
          : t('common.filters.toggle')}
        <ChevronDown size={18} aria-hidden="true" className={cn('transition-transform', isExpanded && 'rotate-180')} />
      </button>
      <div className={cn('max-md:col-span-2 md:contents', !isExpanded && 'max-md:hidden')}>{children}</div>
    </div>
  );
}

/* In line with the page heading. */
const leadCellClasses = 'min-w-0 *:pl-(--sheet-padding)!';

interface SearchCellProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

export function SearchCell({ value, onChange, placeholder }: SearchCellProps) {
  const { t } = useTranslation();

  return (
    <div className={cn(leadCellClasses, 'md:flex-[1.6]')}>
      <Field label={t('common.filters.search')} isFlush>
        {({ id }) => (
          <Input
            id={id}
            type="search"
            value={value}
            placeholder={placeholder}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
      </Field>
    </div>
  );
}

interface FilterSelectProps<Value extends string> {
  label: string;
  /* '' is "all". */
  value: Value | '';
  onChange: (value: Value | '') => void;
  choices: { value: Value; label: string }[];
  allLabel?: string;
  /* Turns the filter off and says why. */
  disabledLabel?: string;
  /* The first cell of the bar. */
  isLead?: boolean;
}

export function FilterSelect<Value extends string>({
  label,
  value,
  onChange,
  choices,
  allLabel,
  disabledLabel,
  isLead = false,
}: FilterSelectProps<Value>) {
  const { t } = useTranslation();

  return (
    <div
      className={cn('md:flex-1', isLead ? leadCellClasses : 'min-w-0 border-border max-md:border-t md:border-l')}
    >
      <Field label={label} isFlush>
        {({ id }) => (
          <Select
            id={id}
            value={value}
            disabled={Boolean(disabledLabel)}
            onChange={(event) => onChange(event.target.value as Value | '')}
          >
            <option value="">{disabledLabel ?? allLabel ?? t('common.filters.all')}</option>
            {choices.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  );
}
