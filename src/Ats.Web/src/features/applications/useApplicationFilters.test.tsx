// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { useApplicationFilters } from './useApplicationFilters';

function setup(url: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  const { result } = renderHook(() => ({ filters: useApplicationFilters(), url: useLocation().search }), { wrapper });
  return result;
}

describe('useApplicationFilters', () => {
  it('should clear the stage when the job changes, because stages belong to a job', () => {
    const result = setup('/applications?job=job-1&stage=stage-1&status=Active');

    act(() => result.current.filters.changeJob('job-2'));

    expect(result.current.filters).toMatchObject({ jobId: 'job-2', stageId: '', status: 'Active' });
  });

  it('should go back to the first page when a filter changes', () => {
    const result = setup('/applications?page=3');

    act(() => result.current.filters.change({ status: 'Hired' }));

    expect(result.current.filters).toMatchObject({ page: 1, status: 'Hired' });
  });

  it('should keep the filters when only the page changes', () => {
    const result = setup('/applications?q=elif&page=3');

    act(() => result.current.filters.change({ page: '4' }));

    expect(result.current.filters).toMatchObject({ page: 4, search: 'elif' });
  });

  it('should clear every filter but stay on the same view', () => {
    const result = setup('/applications?view=board&job=job-1&stage=stage-1&status=Active&q=elif&page=2');

    act(() => result.current.filters.clear());

    expect(result.current.url).toBe('?view=board');
  });

  it('should ignore a status and a page that do not exist', () => {
    const result = setup('/applications?status=Nope&page=-2');

    expect(result.current.filters).toMatchObject({ status: '', page: 1 });
  });
});
