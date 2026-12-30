import { createContext, useEffect, useState, type PropsWithChildren } from 'react';

import { startNotebook } from '../startup';
import { NotebookScreen } from '../ui/NotebookScreen';
import type { Notebook } from './openNotebook';

export const NotebookContext = createContext<Notebook | null>(null);

export function NotebookProvider({ children }: PropsWithChildren) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'loading' | 'error' | Notebook>('loading');

  useEffect(() => {
    let cancelled = false;
    let active: Notebook | undefined;
    startNotebook().then(
      (notebook) => {
        if (cancelled) {
          void notebook.close();
          return;
        }
        active = notebook;
        setState(notebook);
      },
      () => {
        if (!cancelled) setState('error');
      },
    );
    return () => {
      cancelled = true;
      void active?.close();
    };
  }, [attempt]);

  if (state === 'loading') return <NotebookScreen state="loading" />;
  if (state === 'error') {
    return (
      <NotebookScreen
        state="error"
        onRetry={() => {
          setState('loading');
          setAttempt((value) => value + 1);
        }}
      />
    );
  }
  return <NotebookContext.Provider value={state}>{children}</NotebookContext.Provider>;
}
