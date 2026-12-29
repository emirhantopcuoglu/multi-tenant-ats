import { useId, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Upload } from 'lucide-react';
import { Button } from '@/components/ui';
import type { CandidateCv } from '@/features/candidates/candidateProfileApi';
import { cn, focusRing } from '@/lib/cn';
import { formatDay } from '@/lib/formatDay';
import { CV_ACCEPT } from '../cvFile';

const cardClasses =
  'flex h-full w-full items-center justify-between gap-3 rounded-md border px-4 py-3.5 text-left transition-colors';
const selectedClasses = 'border-accent bg-accent-subtle shadow-[inset_0_0_0_1px_var(--accent)]';
const errorClasses = 'border-danger shadow-[inset_0_0_0_1px_var(--danger)]';

interface CvDropZoneProps {
  label: string;
  onSelect: (file: File) => void;
  /* The chosen file, for callers that don't upload it right away. */
  file?: File | null;
  error?: string;
  disabled?: boolean;
  /* The button that opens the file picker, so a form can move the focus to it. */
  buttonRef?: Ref<HTMLButtonElement>;
}

/* Only reports the chosen file; callers validate it. */
export function CvDropZone({ label, onSelect, file, error, disabled, buttonRef }: CvDropZoneProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [isDragging, setIsDragging] = useState(false);

  const openPicker = () => inputRef.current?.click();

  const description = (title: string, details: string) => (
    <span className="min-w-0">
      <span className="line-clamp-2 wrap-anywhere font-bold text-text">{title}</span>
      {!(file && error) && <span className="block text-text-muted">{details}</span>}
      {error && (
        <span id={errorId} className="block font-semibold text-danger">
          {error}
        </span>
      )}
    </span>
  );

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        const dropped = event.dataTransfer.files[0];
        if (!disabled && dropped) onSelect(dropped);
      }}
    >
      {file ? (
        <div className={cn(cardClasses, error ? errorClasses : selectedClasses)}>
          {description(file.name, t('public.apply.chosenFile', { size: formatFileSize(file.size) }))}
          <Button
            ref={buttonRef}
            variant="secondary"
            size="sm"
            className="shrink-0"
            onClick={openPicker}
            aria-describedby={error ? errorId : undefined}
          >
            {t('public.apply.changeCv')}
          </Button>
        </div>
      ) : (
        <button
          ref={buttonRef}
          type="button"
          disabled={disabled}
          onClick={openPicker}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            cardClasses,
            focusRing,
            'cursor-pointer hover:bg-accent-subtle disabled:cursor-not-allowed disabled:opacity-60',
            error ? errorClasses : isDragging ? selectedClasses : 'border-field',
          )}
        >
          {description(label, t('public.apply.cvHint'))}
          <Upload size={20} aria-hidden="true" className="shrink-0" />
        </button>
      )}
      <CvFileInput ref={inputRef} onSelect={onSelect} />
    </div>
  );
}

interface CvFileInputProps {
  ref: Ref<HTMLInputElement>;
  onSelect: (file: File) => void;
}

/* Hidden; the button next to it opens the picker through the ref. */
export function CvFileInput({ ref, onSelect }: CvFileInputProps) {
  return (
    <input
      ref={ref}
      type="file"
      accept={CV_ACCEPT}
      className="hidden"
      onChange={(event) => {
        const picked = event.target.files?.[0];
        if (picked) onSelect(picked);
        // Without this, choosing the same file again wouldn't be reported.
        event.target.value = '';
      }}
    />
  );
}

interface ApplyCvFieldProps {
  savedCv: CandidateCv | null;
  file: File | null;
  /* Null goes back to the saved CV. */
  onChange: (file: File | null) => void;
  error?: string;
  buttonRef?: Ref<HTMLButtonElement>;
}

/* The saved CV is used until another file is chosen. */
export function ApplyCvField({ savedCv, file, onChange, error, buttonRef }: ApplyCvFieldProps) {
  const { t, i18n } = useTranslation();

  if (!savedCv) {
    return (
      <CvDropZone
        label={t('public.apply.uploadCv')}
        file={file}
        onSelect={onChange}
        error={error}
        buttonRef={buttonRef}
      />
    );
  }

  const isSavedCvUsed = file === null;

  return (
    <div className="grid gap-2.5 sm:max-md:grid-cols-2 lg:grid-cols-2">
      <button
        type="button"
        aria-pressed={isSavedCvUsed}
        onClick={() => onChange(null)}
        className={cn(
          cardClasses,
          focusRing,
          'cursor-pointer',
          isSavedCvUsed ? selectedClasses : 'border-field hover:bg-accent-subtle',
        )}
      >
        <span className="min-w-0">
          <span className="line-clamp-2 wrap-anywhere font-bold text-text">{savedCv.fileName}</span>
          <span className="block text-text-muted">
            {t('public.apply.savedCv', { date: formatDay(savedCv.uploadedAtUtc, i18n.language) })}
          </span>
        </span>
        {isSavedCvUsed && <Check size={20} aria-hidden="true" className="shrink-0" />}
      </button>
      <CvDropZone
        label={t('public.apply.uploadNewCv')}
        file={file}
        onSelect={onChange}
        error={error}
        buttonRef={buttonRef}
      />
    </div>
  );
}

function formatFileSize(bytes: number): string {
  const kb = Math.ceil(bytes / 1024);
  if (kb < 1024) return `${kb} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
