// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ResponseBadge } from './ResponseBadge';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('ResponseBadge', () => {
  it('should explain the badge when it is tapped', async () => {
    render(<ResponseBadge />);

    await userEvent.click(screen.getByRole('button', { name: 'responseBadge.label' }));

    expect(screen.getByText('responseBadge.explanation')).toBeVisible();
  });
});
