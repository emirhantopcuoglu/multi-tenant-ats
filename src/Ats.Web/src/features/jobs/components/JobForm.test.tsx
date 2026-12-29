// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { emptyJobValues, type JobFormValues } from '../jobFormSchema';
import { JobForm } from './JobForm';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

const validJob = { title: 'Veri Analisti', country: 'Türkiye', city: 'Ankara' } as const;

function renderForm(values: Partial<JobFormValues>, isDraft = true) {
  const onSubmit = vi.fn();
  render(
    <MemoryRouter>
      <JobForm
        title="Yeni ilan"
        defaultValues={{ ...emptyJobValues(), ...values }}
        isDraft={isDraft}
        submitting={false}
        onSubmit={onSubmit}
      />
    </MemoryRouter>,
  );
  return onSubmit;
}

const button = (name: string) => screen.getByRole('button', { name });
const descriptionBox = () => screen.getByRole('textbox', { name: 'jobForm.description' });

describe('JobForm benefits', () => {
  it('should send the picked benefits with the job', async () => {
    const onSubmit = renderForm(validJob);
    const user = userEvent.setup();

    await user.click(screen.getByLabelText('benefit.BirthdayLeave'));
    await user.click(screen.getByLabelText('benefit.MealCard'));
    await user.click(screen.getByLabelText('benefit.Bonus'));
    await user.click(screen.getByLabelText('benefit.Bonus'));
    await user.click(button('jobForm.saveDraft'));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].benefits).toEqual(['MealCard', 'BirthdayLeave']);
  });

  it('should start with the benefits the job already has', () => {
    renderForm({ benefits: ['Cafeteria'] });

    expect(screen.getByLabelText('benefit.Cafeteria')).toBeChecked();
    expect(screen.getByLabelText('benefit.MealCard')).not.toBeChecked();
  });
});

describe('JobForm publishing', () => {
  it('should save a draft without a description', async () => {
    const onSubmit = renderForm(validJob);

    await userEvent.setup().click(button('jobForm.saveDraft'));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining(validJob), false));
  });

  it('should ask for a description and go to it instead of publishing without one', async () => {
    const onSubmit = renderForm(validJob);

    await userEvent.setup().click(button('jobForm.publish'));

    expect(await screen.findByText('jobForm.descriptionRequiredToPublish')).toBeInTheDocument();
    expect(descriptionBox()).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should only save a job that is already published', () => {
    renderForm(validJob, false);

    expect(button('jobForm.saveChanges')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'jobForm.publish' })).toBeNull();
  });
});

describe('JobForm fields', () => {
  it('should clear the city when the country changes', async () => {
    renderForm(validJob);

    await userEvent.setup().selectOptions(screen.getByLabelText('jobForm.country'), 'Germany');

    expect(screen.getByLabelText('jobForm.city')).toHaveValue('');
  });

  it('should show the description as candidates see it and bring the text back', async () => {
    renderForm({ description: '**Görevler**' });
    const user = userEvent.setup();

    await user.click(button('jobForm.preview'));
    expect(screen.getByText('Görevler').tagName).toBe('STRONG');

    await user.click(button('jobForm.backToWriting'));
    expect(descriptionBox()).toHaveValue('**Görevler**');
  });
});
