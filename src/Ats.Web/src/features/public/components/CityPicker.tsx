import { useState } from 'react';
import * as RadixPopover from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Checkbox, Input } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';
import { foldForSearch } from '@/lib/foldForSearch';

const MAX_NAMES_SHOWN = 2;

interface CityPickerProps {
  id: string;
  labelId: string;
  cities: readonly string[];
  selected: string[];
  onChange: (cities: string[]) => void;
}

/* A list of checkboxes with a search box, since a country can have more than eighty cities. It stays
   open while picking. */
export function CityPicker({ id, labelId, cities, selected, onChange }: CityPickerProps) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const valueId = `${id}-value`;

  const matches = cities
    .filter((city) => foldForSearch(city).includes(foldForSearch(query.trim())))
    .sort((first, second) => first.localeCompare(second, i18n.language));

  function valueText() {
    if (cities.length === 0) return t('public.marketplace.countryFirst');
    if (selected.length === 0) return t('public.marketplace.allCities');
    if (selected.length <= MAX_NAMES_SHOWN) return selected.join(', ');
    return t('public.marketplace.cityCount', { count: selected.length });
  }

  function toggle(city: string, isChecked: boolean) {
    onChange(isChecked ? [...selected, city] : selected.filter((other) => other !== city));
  }

  // The keyboard of a phone would cover the list, so the box is only focused with a mouse.
  function handleOpenFocus(event: Event) {
    if (window.matchMedia?.('(pointer: coarse)').matches) {
      event.preventDefault();
      (event.currentTarget as HTMLElement).focus();
    }
  }

  return (
    <RadixPopover.Root onOpenChange={() => setQuery('')}>
      <RadixPopover.Trigger asChild>
        <button
          id={id}
          type="button"
          disabled={cities.length === 0}
          aria-labelledby={`${labelId} ${valueId}`}
          className="flex w-full cursor-pointer items-center justify-between gap-2 py-0.5 text-left text-base text-text outline-none disabled:cursor-not-allowed disabled:text-text-disabled"
        >
          <span id={valueId} className="truncate">
            {valueText()}
          </span>
          <ChevronDown size={15} className="shrink-0 text-text-muted" aria-hidden="true" />
        </button>
      </RadixPopover.Trigger>
      <RadixPopover.Portal>
        {/* A set height, so the box doesn't jump to the other side of the field as the list gets shorter. */}
        <RadixPopover.Content
          align="end"
          sideOffset={18}
          collisionPadding={12}
          aria-labelledby={labelId}
          onOpenAutoFocus={handleOpenFocus}
          className="z-50 flex h-[min(24rem,var(--radix-popover-content-available-height))] w-[max(18rem,var(--radix-popover-trigger-width))] flex-col rounded-lg border border-border bg-elevated text-text shadow-card outline-none motion-safe:animate-[popover-in_150ms_ease-out]"
        >
          <div className="border-b border-border p-2.5">
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={t('public.marketplace.citySearch')}
              placeholder={t('public.marketplace.citySearch')}
            />
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
            {matches.map((city) => (
              <li key={city}>
                <Checkbox
                  label={city}
                  checked={selected.includes(city)}
                  onChange={(event) => toggle(city, event.target.checked)}
                  className="w-full rounded-md px-2.5 py-2 hover:bg-accent-subtle max-md:py-2.5"
                />
              </li>
            ))}
            {matches.length === 0 && (
              <li className="px-2.5 py-2 text-text-muted">{t('public.marketplace.noCity')}</li>
            )}
          </ul>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className={cn(
                'cursor-pointer rounded-b-lg border-t border-border px-4 py-3 text-left text-sm font-semibold text-accent hover:underline',
                focusRing,
              )}
            >
              {t('public.marketplace.clearCities')}
            </button>
          )}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
