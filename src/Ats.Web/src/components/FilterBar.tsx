import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Field, Input, Select } from '@/components/ui';
import { cn } from '@/lib/cn';

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  activeFilterCount: number;
  /* Shows the filters on phones from the start. */
  startsExpanded?: boolean;
  /* FilterSelect cells. */
  children: ReactNode;
}

/* The search box and the filters over a list, in one row. On phones the filters are behind a button. */
export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder,
  activeFilterCount,
  startsExpanded = false,
  children,
}: FilterBarProps) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(startsExpanded);

  return (
    <div role="search" className="grid grid-cols-[1fr_auto] border-b border-border md:flex">
      <div className="min-w-0 *:pl-(--sheet-padding)! md:flex-[1.6]">
        <Field label={t('common.filters.search')} isFlush>
          {({ id }) => (
            <Input
              id={id}
              type="search"
              value={search}
              placeholder={searchPlaceholder}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          )}
        </Field>
      </div>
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

interface FilterSelectProps<Value extends string> {
  label: string;
  /* '' is "all". */
  value: Value | '';
  onChange: (value: Value | '') => void;
  choices: { value: Value; label: string }[];
  allLabel?: string;
  /* Turns the filter off and says why. */
  disabledLabel?: string;
}

export function FilterSelect<Value extends string>({
  label,
  value,
  onChange,
  choices,
  allLabel,
  disabledLabel,
}: FilterSelectProps<Value>) {
  const { t } = useTranslation();

  return (
    <div className="min-w-0 border-border max-md:border-t md:flex-1 md:border-l">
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
