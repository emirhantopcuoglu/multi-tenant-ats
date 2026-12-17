// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUsers } from '@/features/users/useUsers';
import type { TenantUser } from '@/types/user';
import { InterviewerPicker } from './InterviewerPicker';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/features/users/useUsers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/users/useUsers')>()),
  useUsers: vi.fn(),
}));

const USERS: TenantUser[] = ['Ada', 'Bora', 'Cem', 'Deniz', 'Ece'].map((firstName, index) => ({
  id: `user-${index}`,
  firstName,
  lastName: 'Kaya',
  email: `${firstName.toLowerCase()}@example.com`,
  role: 'Recruiter',
  isActive: true,
}));

function renderPicker(selectedIds: string[], onToggle = vi.fn()) {
  render(<InterviewerPicker selectedIds={selectedIds} onToggle={onToggle} />);
  return onToggle;
}

const box = (firstName: string) => screen.getByRole('checkbox', { name: `${firstName} Kaya` });

describe('InterviewerPicker', () => {
  beforeEach(() => {
    vi.mocked(useUsers).mockReturnValue({ isLoading: false, data: USERS } as ReturnType<typeof useUsers>);
  });

  it('should leave every name open while the panel has room', () => {
    const onToggle = renderPicker(['user-0']);

    fireEvent.click(box('Bora'));

    expect(onToggle).toHaveBeenCalledWith('user-1');
    expect(box('Ece')).toBeEnabled();
    expect(screen.getByText('interviews.form.interviewersLimit')).toBeInTheDocument();
  });

  it('should disable the unticked names once the panel is full', () => {
    renderPicker(['user-0', 'user-1', 'user-2']);

    expect(box('Deniz')).toBeDisabled();
    expect(box('Ece')).toBeDisabled();
    expect(box('Ada')).toBeEnabled();
  });

  it('should let a panel booked before the limit only shrink', () => {
    const onToggle = renderPicker(['user-0', 'user-1', 'user-2', 'user-3']);

    fireEvent.click(box('Ada'));

    expect(onToggle).toHaveBeenCalledWith('user-0');
    expect(box('Ece')).toBeDisabled();
    expect(screen.getByText('interviews.form.interviewersOverLimit')).toBeInTheDocument();
  });
});
