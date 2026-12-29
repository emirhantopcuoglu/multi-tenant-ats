import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui';
import { FieldCellContext, fieldCellClasses } from '@/components/ui/controlClasses';
import { monthNames } from '../../../resumeFormat';
import { currentMonth, selectableYears, type MonthYear } from '../../../resumeRules';

interface MonthYearPickerProps {
  legend: string;
  value: MonthYear;
  onChange: (value: MonthYear) => void;
  error?: string;
  disabled?: boolean;
}

/* Two native selects: on a phone each opens the system wheel, which is quicker than a calendar for a
   month. Once this year is picked, the months still ahead are greyed out. */
export function MonthYearPicker({ legend, value, onChange, error, disabled = false }: MonthYearPickerProps) {
  const { t, i18n } = useTranslation();
  const errorId = useId();
  const months = useMemo(() => monthNames(i18n.language), [i18n.language]);
  const years = useMemo(() => selectableYears(), []);
  const now = currentMonth();
  const isThisYear = Number(value.year) === now.year;
  const describedById = error ? errorId : undefined;

  return (
    <fieldset className="min-w-0" disabled={disabled}>
      {/* A visible legend would sit on top of the cell border. */}
      <legend className="sr-only">{legend}</legend>
      <div className={fieldCellClasses(Boolean(error))}>
        <p aria-hidden="true" className="text-sm font-semibold text-text">
          {legend}
        </p>
        <FieldCellContext value={true}>
          <div className="grid grid-cols-[3fr_2fr] gap-2">
            <Select
              aria-label={`${legend}: ${t('candidateProfile.resume.month')}`}
              aria-describedby={describedById}
              invalid={Boolean(error)}
              value={value.month}
              onChange={(event) => onChange({ ...value, month: event.target.value })}
            >
              <option value="">{t('candidateProfile.resume.month')}</option>
              {months.map((name, index) => (
                <option key={name} value={String(index + 1)} disabled={isThisYear && index + 1 > now.month}>
                  {name}
                </option>
              ))}
            </Select>
            <Select
              aria-label={`${legend}: ${t('candidateProfile.resume.year')}`}
              aria-describedby={describedById}
              invalid={Boolean(error)}
              value={value.year}
              onChange={(event) => onChange({ ...value, year: event.target.value })}
            >
              <option value="">{t('candidateProfile.resume.year')}</option>
              {years.map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </Select>
          </div>
        </FieldCellContext>
        {error && (
          <p id={errorId} className="mt-1 text-sm font-semibold text-danger">
            {error}
          </p>
        )}
      </div>
    </fieldset>
  );
}
