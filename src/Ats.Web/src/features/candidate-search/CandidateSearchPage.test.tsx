// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CandidateSearchPage } from './CandidateSearchPage';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const elif = { id: 'c1', firstName: 'Elif', lastName: 'Karaca', email: 'elif+is@example.test', phone: null };
const useCandidateSearch = vi.fn();
vi.mock('./useCandidateSearch', () => ({
  useCandidateSearch: (...args: unknown[]) => useCandidateSearch(...args),
}));

function renderPage(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <CandidateSearchPage />
    </MemoryRouter>,
  );
}

describe('CandidateSearchPage', () => {
  beforeEach(() => {
    useCandidateSearch.mockReset().mockImplementation((term: string) => ({
      isPending: !term,
      isError: false,
      data: term ? { items: [elif], totalCount: 1, totalPages: 1 } : undefined,
    }));
  });

  it('should search only when the form is sent, from the first page', async () => {
    const user = userEvent.setup();
    renderPage('/candidates?page=3');

    await user.type(screen.getByLabelText('candidateSearch.searchLabel'), ' elif ');
    expect(screen.getByText('candidateSearch.prompt.title')).toBeInTheDocument();
    await user.keyboard('{Enter}');

    expect(useCandidateSearch).toHaveBeenLastCalledWith('elif', 1, 20);
    expect(screen.queryByText('candidateSearch.prompt.title')).toBeNull();
  });

  it('should link a candidate to their applications by email', () => {
    renderPage('/candidates?q=elif');

    expect(screen.getByRole('link', { name: 'Elif Karaca' })).toHaveAttribute(
      'href',
      '/applications?q=elif%2Bis%40example.test',
    );
  });
});
