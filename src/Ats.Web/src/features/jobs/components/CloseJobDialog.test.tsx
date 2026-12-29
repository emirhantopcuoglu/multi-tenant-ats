// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CloseJobDialog } from './CloseJobDialog';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const confirmButton = () => screen.getByRole('button', { name: 'jobs.closeDialog.confirm' });

describe('CloseJobDialog', () => {
  it('asks for a reason instead of closing without one', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<CloseJobDialog open applicationCount={0} onOpenChange={() => {}} onConfirm={onConfirm} submitting={false} />);

    await user.click(confirmButton());

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('jobs.closeDialog.reasonRequired')).toBeInTheDocument();
  });

  it('confirms with the chosen reason', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<CloseJobDialog open applicationCount={0} onOpenChange={() => {}} onConfirm={onConfirm} submitting={false} />);

    await user.selectOptions(screen.getByRole('combobox'), 'Filled');
    await user.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledWith('Filled');
  });

  it('says the applications are kept only when there are any', () => {
    const props = { open: true, onOpenChange: () => {}, onConfirm: () => {}, submitting: false };
    const { rerender } = render(<CloseJobDialog {...props} applicationCount={0} />);
    expect(screen.queryByText(/keptApplications/)).toBeNull();

    rerender(<CloseJobDialog {...props} applicationCount={18} />);
    expect(screen.getByText(/keptApplications/)).toBeInTheDocument();
  });

  // Expired belongs to the system; offering it would let a company fake the one-time republish.
  it('does not offer expired as a reason', () => {
    render(<CloseJobDialog open applicationCount={0} onOpenChange={() => {}} onConfirm={() => {}} submitting={false} />);

    expect(screen.queryByRole('option', { name: 'jobs.closeReason.Expired' })).toBeNull();
  });
});
