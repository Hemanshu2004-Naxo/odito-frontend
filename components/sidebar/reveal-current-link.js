// Room left above the revealed section so its heading does not sit flush against the top edge.
const GAP = 8

/**
 * Scrolls the sidebar's link list so the current page's link is in view. Where they fit, the whole group it belongs to is shown
 * from its heading down: on Business Profile that is "GOOGLE DATA", Search Console, Analytics, Business Profile, Reviews and Posts.
 * Without this the list opens at the top, and the SEO group is long enough to push Google data below the fold.
 *
 * Does nothing when the link is already fully in view, so clicking a link that is on screen never moves the list.
 *
 * @param {HTMLElement | null} box the scrolling element holding the links
 * @returns {boolean} whether the list was scrolled
 */
export function revealCurrentLink(box) {
  const link = box?.querySelector('[aria-current="page"]')
  if (!link) return false

  const boxTop = box.getBoundingClientRect().top
  const offsetOf = (el) => el.getBoundingClientRect().top - boxTop + box.scrollTop
  const linkTop = offsetOf(link)
  const linkBottom = linkTop + link.getBoundingClientRect().height
  const viewTop = box.scrollTop
  const viewBottom = viewTop + box.clientHeight
  if (linkTop >= viewTop && linkBottom <= viewBottom) return false

  // Start at the group's heading when the heading and the link fit on screen together; otherwise start at the link itself.
  const section = link.closest("[data-sidebar-section]")
  const sectionTop = section ? offsetOf(section) : linkTop
  const top = linkBottom - sectionTop + GAP <= box.clientHeight ? sectionTop : linkTop
  box.scrollTop = Math.max(0, top - GAP)
  return true
}
