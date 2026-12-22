/**
 * Where NextAuth may send the browser after sign-in or sign-out. `url` can come from the address bar (callbackUrl), so
 * only this app's own origin is accepted: a full address whose origin is exactly baseUrl's, or a path starting with one
 * "/". Everything else ("//host", look-alike hosts such as https://app.com.evil.com, other schemes) gives baseUrl.
 */
export function safeAuthRedirect(url, baseUrl) {
  try {
    const { origin } = new URL(baseUrl);
    const isPath = url.startsWith('/') && !url.startsWith('//');
    // A path is resolved against baseUrl and compared too: browsers read "/\evil.com" as "//evil.com".
    const target = isPath ? new URL(url, baseUrl) : new URL(url);
    // blob: addresses report the origin inside them, so the scheme is checked as well.
    if (target.origin === origin && /^https?:$/.test(target.protocol)) return target.href;
  } catch { /* not an address */ }
  return baseUrl;
}
