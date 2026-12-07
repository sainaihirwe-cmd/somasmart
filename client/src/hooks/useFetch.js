import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getErrorMessage } from '../services/api';

/**
 * GET data from the API with loading / error state.
 *   const { data, meta, loading, error, reload, setData } = useFetch('/courses', { page, q });
 * - `data` is the `data` field of the API envelope, `meta` is pagination info.
 * - Re-fetches when url or params change. Pass { enabled: false } to skip. Stale responses are ignored.
 */
export function useFetch(url, params, { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, meta: null, loading: enabled, error: null });
  const key = JSON.stringify([url, params]);
  const reqId = useRef(0);

  const run = useCallback(async () => {
    if (!enabled || !url) return;
    const id = ++reqId.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const clean = params ? Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)) : undefined;
      const res = await api.get(url, { params: clean });
      if (id === reqId.current) setState({ data: res.data.data, meta: res.data.meta || null, loading: false, error: null });
    } catch (err) {
      if (id === reqId.current) setState((s) => ({ ...s, loading: false, error: getErrorMessage(err) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  useEffect(() => { run(); }, [run]);
  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);
  return { ...state, reload: run, setData };
}

/** Debounce a changing value (e.g. search box text). */
export function useDebounced(value, delay = 400) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), delay); return () => clearTimeout(t); }, [value, delay]);
  return v;
}
