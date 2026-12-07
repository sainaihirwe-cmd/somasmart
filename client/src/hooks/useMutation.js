import { useCallback, useState } from 'react';
import { api, getErrorMessage, getFieldErrors } from '../services/api';
import { useToast } from '../contexts/ToastContext';

/**
 * Run a write request with loading + error handling + toasts.
 *   const { run, loading, fieldErrors } = useMutation();
 *   const res = await run(() => api.post('/x', body), { success: 'Saved' });   // returns response.data or undefined on failure
 * `fieldErrors` is {field: message} for 400 validation errors so forms can show inline messages.
 */
export function useMutation() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const run = useCallback(async (fn, { success, silent } = {}) => {
    setLoading(true); setFieldErrors({});
    try {
      const res = await fn(api);
      if (success) toast.success(success);
      return res.data;
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      if (!silent) toast.error(getErrorMessage(err));
      return undefined;
    } finally {
      setLoading(false);
    }
  }, [toast]);
  return { run, loading, fieldErrors, clearErrors: () => setFieldErrors({}) };
}
