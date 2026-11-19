/**
 * Which sidebar link is "current" for a path: the exact match, or the link
 * whose href is the deepest prefix of the path (a detail page such as
 * /app/google-ai-overview/questions/abc keeps "Questions" current). A parent
 * is never current while one of its children is.
 */

/** @param {string} pathname @param {string} href */
export function matchesHref(pathname, href) {
  if (!pathname || !href) return false
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * @param {string} pathname
 * @param {{ href: string, children?: { href: string }[] }} item
 * @returns {boolean} whether the item itself (not one of its children) is current
 */
export function isItemCurrent(pathname, item) {
  if (!matchesHref(pathname, item.href)) return false
  return !(item.children ?? []).some((c) => matchesHref(pathname, c.href))
}

/**
 * The single current href among a flat list of links: exact match first,
 * otherwise the longest matching prefix.
 *
 * @param {string} pathname
 * @param {string[]} hrefs
 * @returns {string | null}
 */
export function currentHref(pathname, hrefs) {
  if (hrefs.includes(pathname)) return pathname
  const prefixes = hrefs.filter((h) => matchesHref(pathname, h))
  return prefixes.sort((a, b) => b.length - a.length)[0] ?? null
}
