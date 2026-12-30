/**
 * The page to return to after signing in, carried as /login?next=/app/agent?run=... (an approval link from an email or from
 * WordPress opened while signed out).
 *
 * `next` comes from the address bar, so anyone can craft it: only a path inside this app (/app or /app/...) is accepted.
 * External addresses, protocol-relative ones (//host, /\host), other schemes and control characters give null.
 */
const BASE = 'http://same-origin.invalid';

export function safeNextPath(value) {
  if (typeof value !== 'string' || value.length > 2000) return null;
  if (!value.startsWith('/') || /[\\\u0000-\u001F\u007F]/.test(value)) return null;
  let url;
  try { url = new URL(value, BASE); } catch { return null; }
  if (url.origin !== BASE) return null;
  // Checked after parsing, so /app/../login cannot pass as an /app page.
  if (url.pathname !== '/app' && !url.pathname.startsWith('/app/')) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Where to send a signed-out visitor of `location`: /login, remembering the page when it is an app page. */
export function loginPathFor(location) {
  const next = safeNextPath(`${location?.pathname || ''}${location?.search || ''}`);
  return next ? `/login?next=${encodeURIComponent(next)}` : '/login';
}

/** The safe `next` of the current address, or `fallback`. */
export function nextFromLocation(location, fallback) {
  return safeNextPath(new URLSearchParams(location?.search || '').get('next')) || fallback;
}
