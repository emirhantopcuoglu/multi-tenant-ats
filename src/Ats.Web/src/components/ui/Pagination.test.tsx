// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from './Pagination';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe('Pagination', () => {
  it('should go to the next page and not before the first one', async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={1} pageCount={3} onPageChange={onPageChange} />);

    await userEvent.setup().click(screen.getByRole('button', { name: 'common.pagination.next' }));

    expect(onPageChange).toHaveBeenCalledWith(2);
    expect(screen.getByRole('button', { name: 'common.pagination.previous' })).toBeDisabled();
  });

  it('should not go past the last page', () => {
    render(<Pagination page={3} pageCount={3} onPageChange={() => {}} />);

    expect(screen.getByRole('button', { name: 'common.pagination.next' })).toBeDisabled();
  });

  it('should render nothing for a single page', () => {
    const { container } = render(<Pagination page={1} pageCount={1} onPageChange={() => {}} />);

    expect(container).toBeEmptyDOMElement();
  });
});
