// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSearchInput } from './useSearchInput';

const LONGER_THAN_DEBOUNCE_MS = 1_000;

describe('useSearchInput', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function setup(search = '') {
    const onSearch = vi.fn();
    const hook = renderHook((props) => useSearchInput(props.search, onSearch), { initialProps: { search } });
    const type = (text: string) => act(() => hook.result.current[1](text));
    const wait = () => act(() => vi.advanceTimersByTime(LONGER_THAN_DEBOUNCE_MS));
    return { hook, onSearch, type, wait };
  }

  it('should search once, with the trimmed text, after the typing stops', () => {
    const { onSearch, type, wait } = setup();

    type('el');
    type('elif ');
    wait();

    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('elif');
  });

  it('should empty the box when the search is cleared elsewhere, and not search again', () => {
    const { hook, onSearch, wait } = setup('elif');

    hook.rerender({ search: '' });
    wait();

    expect(hook.result.current[0]).toBe('');
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('should keep a trailing space while the user is still typing', () => {
    const { hook, type } = setup();

    type('elif ');
    hook.rerender({ search: 'elif' });

    expect(hook.result.current[0]).toBe('elif ');
  });
});
