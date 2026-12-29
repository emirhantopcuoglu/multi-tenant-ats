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
            className="shrink-0 whitespace-nowrap rounded-t-sm px-4 py-3 font-semibold text-text-muted outline-none transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent data-[state=active]:text-text data-[state=active]:shadow-[inset_0_-4px_0_var(--highlight)]"
          >
            {tab.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {children}
    </RadixTabs.Root>
  );
}

export function TabPanel({ value, children }: { value: string; children: ReactNode }) {
  return (
    <RadixTabs.Content value={value} className="pt-4 focus:outline-none">
      {children}
    </RadixTabs.Content>
  );
}
