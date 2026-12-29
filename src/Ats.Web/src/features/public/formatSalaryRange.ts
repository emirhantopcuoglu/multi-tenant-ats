import type { PublicJobDetail } from '@/types/job';

type Salary = Pick<PublicJobDetail, 'salaryMin' | 'salaryMax' | 'salaryCurrency'>;

/* Null when the company didn't enter one. Intl throws on an unknown currency code, so that falls back
   to plain numbers. */
export function formatSalaryRange({ salaryMin, salaryMax, salaryCurrency }: Salary, language: string): string | null {
  if (salaryMin === null || salaryMax === null || !salaryCurrency) return null;

  try {
    const formatter = new Intl.NumberFormat(language, {
      style: 'currency',
      currency: salaryCurrency,
      maximumFractionDigits: 0,
    });
    return `${formatter.format(salaryMin)} – ${formatter.format(salaryMax)}`;
  } catch {
    return `${salaryMin.toLocaleString(language)} – ${salaryMax.toLocaleString(language)} ${salaryCurrency}`;
  }
}
