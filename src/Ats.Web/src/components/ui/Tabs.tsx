import type { ReactNode } from 'react';
import * as RadixTabs from '@radix-ui/react-tabs';

export interface TabItem {
  value: string;
  label: ReactNode;
}

interface TabsProps {
  value: string;
  onValueChange: (value: string) => void;
  items: TabItem[];
  children: ReactNode;
}

/* Reaches the edges of the sheet, with the first label in line with the page heading. */
export function Tabs({ value, onValueChange, items, children }: TabsProps) {
  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange}>
      {/* Scrolls sideways on narrow screens. The baseline is an inset shadow, not a border, because a
          scroll container would clip a tab underline drawn over its border. */}
      <RadixTabs.List className="flex overflow-x-auto shadow-[inset_0_-1px_0_var(--color-border)]">
        {items.map((tab) => (
          <RadixTabs.Trigger
            key={tab.value}
            value={tab.value}
            // A tab cut off at the edge of a phone comes fully into view.
            onClick={(event) => event.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })}
            className="shrink-0 whitespace-nowrap rounded-t-sm px-4 py-3 font-semibold text-text-muted outline-none transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent data-[state=active]:text-text data-[state=active]:shadow-[inset_0_-4px_0_var(--highlight)] first:pl-(--sheet-padding) md:px-6 md:py-3.5"
          >
            {tab.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {children}
    </RadixTabs.Root>
  );
}

/* The content brings its own padding. */
export function TabPanel({ value, children }: { value: string; children: ReactNode }) {
  return (
    <RadixTabs.Content value={value} className="focus:outline-none">
      {children}
    </RadixTabs.Content>
  );
}
