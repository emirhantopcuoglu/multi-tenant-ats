// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { emptyJobValues } from '../jobFormSchema';
import { JobForm } from './JobForm';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

describe('JobForm benefits', () => {
  it('should send the picked benefits with the job', async () => {
    const onSubmit = vi.fn();
    render(
      <JobForm
        defaultValues={{ ...emptyJobValues(), title: 'Veri Analisti', country: 'Turkey', city: 'Ankara' }}
        mode="create"
        showPublish={false}
        submitting={false}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    const user = userEvent.setup();

    await user.click(screen.getByLabelText('jobBenefit.BirthdayLeave'));
    await user.click(screen.getByLabelText('jobBenefit.MealCard'));
    await user.click(screen.getByLabelText('jobBenefit.Bonus'));
    await user.click(screen.getByLabelText('jobBenefit.Bonus'));
    await user.click(screen.getByRole('button', { name: 'jobForm.saveDraft' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].benefits).toEqual(['MealCard', 'BirthdayLeave']);
  });

  it('should start with the benefits the job already has', () => {
    render(
      <JobForm
        defaultValues={{ ...emptyJobValues(), benefits: ['Cafeteria'] }}
        mode="edit"
        showPublish={false}
        submitting={false}
        onSubmit={() => {}}
        onCancel={() => {}}
      />,
    );

    expect(screen.getByLabelText('jobBenefit.Cafeteria')).toBeChecked();
    expect(screen.getByLabelText('jobBenefit.MealCard')).not.toBeChecked();
  });
});
