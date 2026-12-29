import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { textLinkClasses } from '@/components/ui';
import { cn } from '@/lib/cn';

/* Static class names, so Tailwind sees them. */
const CLAMP_CLASSES = { 3: 'line-clamp-3', 6: 'line-clamp-6' } as const;

interface ExpandableTextProps {
  text: string;
  lines: keyof typeof CLAMP_CLASSES;
}

/* Long text cut to a few lines. The toggle shows only when the text is actually cut. */
export function ExpandableText({ text, lines }: ExpandableTextProps) {
  const { t } = useTranslation();
  const paragraphRef = useRef<HTMLParagraphElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCut, setIsCut] = useState(false);

  /* Measured again whenever the box resizes, since the width decides where the lines break. */
  useLayoutEffect(() => {
    const paragraph = paragraphRef.current;
    if (!paragraph) return;
    const observer = new ResizeObserver(() => setIsCut(paragraph.scrollHeight > paragraph.clientHeight + 1));
    observer.observe(paragraph);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div>
      <p
        ref={paragraphRef}
        className={cn('whitespace-pre-line wrap-break-word', !isExpanded && CLAMP_CLASSES[lines])}
      >
        {text}
      </p>
      {(isCut || isExpanded) && (
        <button
          type="button"
          onClick={() => setIsExpanded((expanded) => !expanded)}
          className={cn('mt-2', textLinkClasses)}
        >
          {isExpanded ? t('common.showLess') : t('common.showMore')}
        </button>
      )}
    </div>
  );
}
