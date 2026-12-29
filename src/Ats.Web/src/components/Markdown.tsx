import ReactMarkdown from 'react-markdown';
import { cn } from '@/lib/cn';

/* react-markdown sanitizes by default. Shared by the job form preview and the public job page so
   both render the same. */
const ELEMENT_CLASSES =
  'space-y-3 wrap-break-word text-text [&_a]:text-accent [&_a]:underline [&_code]:rounded [&_code]:bg-divider [&_code]:px-1 [&_h3]:mt-6.5 [&_h3]:text-xl [&_h3]:font-extrabold [&_h3]:tracking-tight [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5';

/* The page already has its own h1 and h2. */
const COMPONENTS = { h1: 'h3', h2: 'h3' } as const;

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn(ELEMENT_CLASSES, className)}>
      <ReactMarkdown components={COMPONENTS}>{children}</ReactMarkdown>
    </div>
  );
}
