import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../types/domain';
import type { MemeBattleApi } from '../types/domain';
import { useAppContext } from './AppContext';

/** Loads data for a page. `load` must be stable (module-level or memoised): a new one refetches. */
export function useApiData<T>(load: (api: MemeBattleApi, signal: AbortSignal) => Promise<T>) {
  const { api, dataVersion, markSessionExpired } = useAppContext();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!api) return;
    const controller = new AbortController();
    setError(null);
    load(api, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) markSessionExpired();
        setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      });
    return () => controller.abort();
  }, [api, load, dataVersion, version, markSessionExpired]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, setData, error, reload };
}
