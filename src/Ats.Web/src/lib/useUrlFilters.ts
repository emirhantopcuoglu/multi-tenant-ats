import { useSearchParams } from 'react-router-dom';

/* The filters and the page of a list live in the URL, so a link or a refresh brings them back. */
export function useUrlFilters<Param extends string>() {
  const [searchParams, setSearchParams] = useSearchParams();

  /* An empty value removes the filter. Any change but the page itself goes back to the first page. */
  const change = (changes: Partial<Record<Param | 'page', string>>) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete('page');
        for (const [key, value] of Object.entries<string | undefined>(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  };

  const pageParam = Number(searchParams.get('page'));
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  return { searchParams, page, change };
}
