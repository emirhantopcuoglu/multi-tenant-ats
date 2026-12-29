import { useEffect, useEffectEvent, useState } from 'react';

const SEARCH_DEBOUNCE_MS = 350;

/* The text of a search box whose value lives in the URL. The URL follows once the typing stops, and the
   box follows the URL when something else changes it, such as "Clear filters". */
export function useSearchInput(search: string, onSearch: (search: string) => void) {
  const [input, setInput] = useState(search);
  const [lastSearch, setLastSearch] = useState(search);
  if (lastSearch !== search) {
    setLastSearch(search);
    if (input.trim() !== search) setInput(search);
  }

  const applyInput = useEffectEvent(() => {
    if (input.trim() !== search) onSearch(input.trim());
  });
  useEffect(() => {
    const handle = setTimeout(() => applyInput(), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [input]);

  return [input, setInput] as const;
}
