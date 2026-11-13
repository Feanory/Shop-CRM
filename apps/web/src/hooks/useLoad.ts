import { useEffect, useState, type DependencyList } from 'react';
import { notifyError } from '../utils/notify';

interface LoadState<T> {
  /** Last loaded value; kept while a reload is running so the screen does not flash. */
  data: T | null;
  loading: boolean;
}

/**
 * Loads data when `deps` change and tracks the loading flag. Errors go to notifyError.
 * Answers to outdated requests (deps changed meanwhile) are ignored.
 */
export const useLoad = <T,>(load: () => Promise<T>, deps: DependencyList): LoadState<T> => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    setLoading(true);
    load()
      .then((result) => {
        if (current) {
          setData(result);
        }
      })
      .catch(notifyError)
      .finally(() => {
        if (current) {
          setLoading(false);
        }
      });
    return () => {
      current = false;
    };
    // The caller lists what the request depends on, like useEffect.
  }, deps);

  return { data, loading };
};
