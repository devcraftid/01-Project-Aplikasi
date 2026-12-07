import { useCallback, useEffect, useState } from 'react';

export function useAsyncData<T>(fetcher: () => Promise<T>, immediate = true) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      setError(null);
      try {
        const result = await fetcher();
        setData(result);
        return result;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.';
        if (!silent) {
          setError(message);
        }
        return null;
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [fetcher]
  );

  useEffect(() => {
    if (immediate) {
      void execute(false);
    }
  }, [execute, immediate]);

  const refresh = useCallback(() => execute(false), [execute]);
  const silentRefresh = useCallback(() => execute(true), [execute]);

  return { data, setData, loading, error, refresh, silentRefresh };
}
