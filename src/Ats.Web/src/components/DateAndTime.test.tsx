// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DateAndTime } from './DateAndTime';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: { language: 'tr' } }) }));

describe('DateAndTime', () => {
  it('should show the time next to the date', () => {
    // Built from local parts, so the test doesn't depend on the machine's time zone.
    const appliedAt = new Date(new Date().getFullYear(), 11, 28, 14, 30).toISOString();

    render(<DateAndTime iso={appliedAt} />);

    expect(screen.getByText('28 Ara').closest('time')).toHaveTextContent('28 Ara 14:30');
  });
});
