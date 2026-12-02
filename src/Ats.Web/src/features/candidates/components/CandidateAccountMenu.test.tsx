// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { CandidateUser } from '@/types/auth';
import { CandidateAccountMenu } from './CandidateAccountMenu';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
const logout = vi.fn();
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => ({ logout }) }));

const candidate: CandidateUser = {
  kind: 'candidate',
  id: 'candidate-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.test',
  status: 'Active',
  deletionDueAtUtc: null,
  isEmailVerified: true,
};

describe('CandidateAccountMenu', () => {
  it('should offer the pages the phone header hides, then sign out', async () => {
    render(
      <MemoryRouter>
        <CandidateAccountMenu user={candidate} />
      </MemoryRouter>,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'common.accountMenu' }));

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'candidateProfile.title',
      'candidateAuth.myApplications',
      'candidateAuth.myInterviews',
      'candidateSettings.title',
      'common.signOut',
    ]);
    await user.click(screen.getByRole('menuitem', { name: 'common.signOut' }));
    expect(logout).toHaveBeenCalled();
  });
});
