import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { DRIVING_LICENSE_CLASSES, type DrivingLicenseClass } from '@/types/enums';

interface DrivingLicenseSelectProps {
  id: string;
  labelId: string;
  value: DrivingLicenseClass[];
  onChange: (value: DrivingLicenseClass[]) => void;
}

/* A menu of checkboxes, since a candidate can hold several classes. The menu stays open while picking. */
export function DrivingLicenseSelect({ id, labelId, value, onChange }: DrivingLicenseSelectProps) {
  const { t } = useTranslation();
  const valueId = `${id}-value`;

  const toggle = (licenseClass: DrivingLicenseClass, checked: boolean) => {
    const picked = checked ? [...value, licenseClass] : value.filter((item) => item !== licenseClass);
    onChange(DRIVING_LICENSE_CLASSES.filter((item) => picked.includes(item)));
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          id={id}
          type="button"
          aria-labelledby={`${labelId} ${valueId}`}
          className="flex h-9.5 w-full items-center justify-between gap-2 rounded-lg border border-border bg-bg px-3 text-left text-sm outline-none transition-shadow focus:border-accent focus:ring-3 focus:ring-accent-subtle"
        >
          <span id={valueId} className={cn('truncate', value.length > 0 ? 'text-text' : 'text-text-muted')}>
            {value.length > 0 ? value.join(', ') : t('candidateProfile.personal.notSelected')}
          </span>
          <ChevronDown size={15} className="shrink-0 text-text-muted" aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 grid w-[var(--radix-dropdown-menu-trigger-width)] grid-cols-3 gap-1 rounded-xl border border-border bg-elevated p-1.5 shadow-card"
        >
          {DRIVING_LICENSE_CLASSES.map((licenseClass) => (
            <DropdownMenu.CheckboxItem
              key={licenseClass}
              checked={value.includes(licenseClass)}
              onCheckedChange={(checked) => toggle(licenseClass, checked)}
              onSelect={(event) => event.preventDefault()}
              className="group flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-text outline-none data-[highlighted]:bg-divider"
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-border bg-bg group-data-[state=checked]:border-accent group-data-[state=checked]:bg-accent">
                <DropdownMenu.ItemIndicator>
                  <Check size={12} strokeWidth={3} className="text-accent-fg" aria-hidden="true" />
                </DropdownMenu.ItemIndicator>
              </span>
              {licenseClass}
            </DropdownMenu.CheckboxItem>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
