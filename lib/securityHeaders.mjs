/**
 * Content-Security-Policy and HSTS for the website (security hardening step 5). Used by next.config.mjs.
 *
 * CSP starts in REPORT-ONLY mode: browsers block nothing, they only send what the policy would have blocked to
 * POST /api/security/csp-report on the backend (odito_backend/src/middleware/cspReport.js, server log).
 * Once a week of reports is clean, set CSP_ENFORCE=true and rebuild to make it blocking.
 *
 * HSTS (always use HTTPS) is off unless ENABLE_HSTS=true. Only turn it on once the live site, on this exact host,
 * works fully over HTTPS: browsers remember it for a year. It deliberately does not cover subdomains.
 *
 * Next.js reads these at build time, so changing CSP_ENFORCE / ENABLE_HSTS needs a rebuild.
 */

const originOf = (url) => {
  try { return new URL(url).origin; } catch { return null; }
};
const wsOriginOf = (origin) => (origin ? origin.replace(/^http/, 'ws') : null);

export function buildContentSecurityPolicy({ apiUrl, socketUrl, isDev = false, reportUri = null } = {}) {
  const apiOrigin = originOf(apiUrl);
  const socketOrigin = originOf(socketUrl) || apiOrigin;
  const connect = ["'self'", apiOrigin, socketOrigin, wsOriginOf(socketOrigin), wsOriginOf(apiOrigin), 'https://challenges.cloudflare.com'];
  const directives = {
    'default-src': ["'self'"],
    // Next.js puts small inline scripts on every page; a nonce-based policy would remove 'unsafe-inline' (later step).
    'script-src': ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : []), 'https://challenges.cloudflare.com'],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    // Avatars, post images, site favicons and social previews come from many hosts.
    'img-src': ["'self'", 'data:', 'blob:', 'https:', ...(isDev ? ['http:'] : [])],
    'media-src': ["'self'", 'blob:', apiOrigin],
    'connect-src': connect,
    // Turnstile's challenge, the business map preview, page previews (sandboxed srcDoc).
    'frame-src': ["'self'", 'https:'],
    'frame-ancestors': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'", 'https://accounts.google.com'],
  };
  if (!isDev) directives['upgrade-insecure-requests'] = [];
  // report-uri only: with report-to also present Chrome switches to the Reporting API, whose reports never reached the
  // backend in testing (2026-12-17), while report-uri reports arrive at once. All major browsers still honour report-uri.
  if (reportUri) directives['report-uri'] = [reportUri];
  return Object.entries(directives)
    .map(([name, values]) => [name, ...[...new Set(values.filter(Boolean))]].join(' '))
    .join('; ');
}

/** The extra headers next.config.mjs adds to every response. */
export function securityHeaders(env = process.env) {
  const isDev = env.NODE_ENV !== 'production';
  const apiOrigin = originOf(env.NEXT_PUBLIC_API_URL);
  const reportUri = apiOrigin ? `${apiOrigin}/api/security/csp-report` : null;
  const csp = buildContentSecurityPolicy({ apiUrl: env.NEXT_PUBLIC_API_URL, socketUrl: env.NEXT_PUBLIC_SOCKET_URL, isDev, reportUri });
  const headers = [
    { key: env.CSP_ENFORCE === 'true' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only', value: csp },
  ];
  if (env.ENABLE_HSTS === 'true') headers.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000' });
  return headers;
}
