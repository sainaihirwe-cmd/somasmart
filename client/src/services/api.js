import axios from 'axios';

const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const baseURL = configuredApiUrl
  ? (/\/api$/i.test(configuredApiUrl) ? configuredApiUrl : `${configuredApiUrl}/api`)
  : '/api';

/**
 * Axios instance. Auth uses an httpOnly cookie set by the server (withCredentials) — the token is never
 * readable by JavaScript, so XSS cannot steal it.
 */
export const api = axios.create({ baseURL, withCredentials: true, timeout: 30000 });

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || '';
    // A 401 on a protected call means the session expired — tell the app (but not for the login/me probes themselves).
    if (status === 401 && !url.startsWith('/auth/login') && !url.startsWith('/auth/me') && !url.startsWith('/auth/register')) {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    return Promise.reject(err);
  }
);

/** Human-friendly message from any axios error. */
export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  if (err.code === 'ECONNABORTED') return 'The request timed out. Check your connection and try again.';
  if (!err.response) return 'Cannot reach the server. Check your internet connection and try again.';
  const d = err.response.data;
  if (d?.details?.length) return d.details.map((x) => (x.field ? `${x.field}: ${x.message}` : x.message)).join(' • ');
  return d?.message || fallback;
}

/** Field-level errors ({field: message}) from a 400 validation response, for forms. */
export function getFieldErrors(err) {
  const out = {};
  for (const d of err?.response?.data?.details || []) if (d.field) out[d.field] = d.message;
  return out;
}

// Convenience helpers that unwrap { success, data, meta }
export const get = (url, params) => api.get(url, { params }).then((r) => r.data);
export const post = (url, body, cfg) => api.post(url, body, cfg).then((r) => r.data);
export const put = (url, body) => api.put(url, body).then((r) => r.data);
export const patch = (url, body, cfg) => api.patch(url, body, cfg).then((r) => r.data);
export const del = (url) => api.delete(url).then((r) => r.data);

/** Fetch a protected file as a blob (for previews/downloads that need the auth cookie). */
export async function fetchBlob(url) {
  const res = await api.get(url, { responseType: 'blob' });
  return res.data;
}

export async function downloadFile(url, filename) {
  const blob = await fetchBlob(url);
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href; a.download = filename || 'download'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10000);
}
