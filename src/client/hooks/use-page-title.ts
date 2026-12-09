import { useEffect } from 'react';

/** Give each page its own document title so tabs, history and screen readers can tell them apart. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
