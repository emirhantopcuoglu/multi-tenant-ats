// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LogoWithResponseMark, LogoWithResponseRing, ResponseBadgeChip } from './ResponseBadge';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const logo = { name: 'Kervan Gıda', slug: 'kervan-gida', logoId: null };

describe('ResponseBadge', () => {
  it('should name the badge for screen readers when the company has it', () => {
    render(<LogoWithResponseMark {...logo} hasResponseBadge />);

    expect(screen.getByText('responseBadge.label')).toHaveClass('sr-only');
  });

  it('should show only the logo when the company has no badge', () => {
    const { container } = render(
      <>
        <LogoWithResponseMark {...logo} hasResponseBadge={false} />
        <LogoWithResponseRing {...logo} hasResponseBadge={false} />
      </>,
    );

    expect(screen.queryByText('responseBadge.label')).toBeNull();
    expect(container.querySelector('.response-ring')).toBeNull();
  });

  it('should explain the badge when the "i" is tapped', async () => {
    render(<ResponseBadgeChip />);

    await userEvent.click(screen.getByRole('button', { name: 'responseBadge.about' }));

    expect(screen.getByText('responseBadge.explanation')).toBeVisible();
  });
});
