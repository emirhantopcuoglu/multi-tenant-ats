// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FilterBar, FilterSelect, SearchCell } from './FilterBar';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function renderBar(status: 'Draft' | '' = '') {
  const onSearchChange = vi.fn();
  const onStatusChange = vi.fn();
  render(
    <FilterBar
      lead={<SearchCell value="" onChange={onSearchChange} placeholder="" />}
      activeFilterCount={status ? 1 : 0}
    >
      <FilterSelect
        label="Status"
        value={status}
        onChange={onStatusChange}
        choices={[{ value: 'Draft', label: 'Taslak' }]}
      />
    </FilterBar>,
  );
  return { onSearchChange, onStatusChange };
}

describe('FilterBar', () => {
  it('should report the typed text and the chosen filter', async () => {
    const { onSearchChange, onStatusChange } = renderBar();
    const user = userEvent.setup();

    await user.type(screen.getByRole('searchbox', { name: 'common.filters.search' }), 'a');
    await user.selectOptions(screen.getByLabelText('Status'), 'Draft');

    expect(onSearchChange).toHaveBeenCalledWith('a');
    expect(onStatusChange).toHaveBeenCalledWith('Draft');
  });

  it('should open and close the filters on phones', async () => {
    renderBar();
    const toggle = screen.getByRole('button', { name: 'common.filters.toggle' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await userEvent.setup().click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('should say on the closed button that a filter is on', () => {
    renderBar('Draft');

    expect(screen.getByRole('button', { name: 'common.filters.toggleWithCount' })).toBeInTheDocument();
  });
});
