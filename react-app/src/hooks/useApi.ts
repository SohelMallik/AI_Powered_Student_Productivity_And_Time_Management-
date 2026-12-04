// ============================================================
// useApi Hook – generic data fetching with loading/error state
// ============================================================
// A reusable React hook that wraps one API call. Every page needs
// the same pattern: start loading, get the data, handle errors,
// and be able to retry. This hook does all of that once so each
// page can just call `useApi(...)` and get { data, loading, error }.
import { useState, useEffect, useCallback } from 'react';
import type { AxiosPromise } from 'axios';

/**
 * What `useApi` returns to the caller.
 * - `data`    : the payload from the API, or null before/without a response
 * - `loading` : true while the request is in flight
 * - `error`   : a human-readable error message, or null when things are fine
 * - `refetch` : call this to re-run the request (e.g. after a change)
 */
interface UseApiState<T> {
  data    : T | null;
  loading : boolean;
  error   : string | null;
  refetch : () => void;
}

/**
 * Runs an API request and exposes loading/error state plus a refetch button.
 *
 * @param fetcher - a function that returns an Axios request, e.g. `() => tasksApi.getAll()`
 * @param deps    - values that, when changed, should trigger a fresh fetch
 *                  (same idea as useEffect dependencies)
 * @returns {UseApiState<T>} data / loading / error / refetch
 */
export function useApi<T>(
  fetcher: () => AxiosPromise<{ success: boolean; data: T }>,
  deps: unknown[] = []
): UseApiState<T> {
  // Holds the API payload once the request succeeds (null until then).
  const [data,    setData]    = useState<T | null>(null);
  // Starts as true because the very first fetch begins immediately.
  const [loading, setLoading] = useState(true);
  // Holds an error message if the request fails; null when all is well.
  const [error,   setError]   = useState<string | null>(null);

  // `useCallback` keeps the same function instance as long as `deps`
  // don't change, which prevents the useEffect below from looping forever.
  const fetch = useCallback(async () => {
    setLoading(true);  // every new attempt starts in the "loading" state
    setError(null);    // clear any error left over from a previous attempt
    try {
      const res = await fetcher();
      // Our API wraps payloads as { success, data } — take the inner "data".
      setData(res.data.data);
    } catch (e: unknown) {
      // Not all thrown values are Error objects, so check before reading .message.
      setError(e instanceof Error ? e.message : 'Unknown error');
    } finally {
      // Runs whether the request succeeded or failed — always stop the spinner.
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // Fire the fetch once on mount, and again whenever `fetch`
  // is recreated because a dependency in `deps` changed.
  useEffect(() => { fetch(); }, [fetch]);

  // Expose the state and let callers re-run the request via `refetch`.
  return { data, loading, error, refetch: fetch };
}
