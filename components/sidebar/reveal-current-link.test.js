import { describe, it, expect } from 'vitest'
import { revealCurrentLink } from './reveal-current-link'

/**
 * jsdom has no layout, so each element gets a fixed offset inside the list and getBoundingClientRect is worked out from the list's
 * scrollTop, the way a browser would. The list is 300px tall and starts 200px down the page (below the logo and project card).
 */
function sidebar({ clientHeight = 300, sections }) {
  const box = document.createElement('div')
  let scrollTop = 0
  Object.defineProperty(box, 'scrollTop', { get: () => scrollTop, set: (v) => { scrollTop = v } })
  Object.defineProperty(box, 'clientHeight', { value: clientHeight })
  box.getBoundingClientRect = () => ({ top: 200, height: clientHeight })
  const place = (el, offset, height) => {
    el.getBoundingClientRect = () => ({ top: 200 + offset - scrollTop, height })
  }
  for (const s of sections) {
    const section = document.createElement('div')
    section.setAttribute('data-sidebar-section', s.id)
    place(section, s.top, s.height)
    for (const l of s.links) {
      const link = document.createElement('a')
      link.textContent = l.label
      if (l.current) link.setAttribute('aria-current', 'page')
      place(link, l.top, 34)
      section.appendChild(link)
    }
    box.appendChild(section)
  }
  return box
}

const SITE_AUDIT = { id: 'site-audit', top: 0, height: 180, links: [{ label: 'On-Page', top: 30 }, { label: 'Technical', top: 65 }] }
const googleData = (current) => ({
  id: 'google-data',
  top: 900,
  height: 210,
  links: ['Search Console', 'Analytics', 'Business Profile', 'Reviews', 'Posts'].map((label, i) => ({ label, top: 930 + i * 35, current: label === current })),
})

describe('revealCurrentLink', () => {
  it('on Business Profile, scrolls so the Google data heading, Search Console and Analytics show above it', () => {
    const box = sidebar({ sections: [SITE_AUDIT, googleData('Business Profile')] })
    expect(revealCurrentLink(box)).toBe(true)
    expect(box.scrollTop).toBe(892) // the section's top (900) less the 8px gap
    const link = box.querySelector('[aria-current="page"]').getBoundingClientRect()
    expect(link.top).toBeGreaterThanOrEqual(200)
    expect(link.top + link.height).toBeLessThanOrEqual(500)
  })

  it('leaves the list alone when the current link is already in view', () => {
    const box = sidebar({ sections: [{ ...SITE_AUDIT, links: [{ label: 'On-Page', top: 30, current: true }] }, googleData(null)] })
    expect(revealCurrentLink(box)).toBe(false)
    expect(box.scrollTop).toBe(0)
  })

  it('starts at the link itself when the group is too tall to show heading and link together', () => {
    const box = sidebar({ clientHeight: 120, sections: [SITE_AUDIT, googleData('Posts')] })
    expect(revealCurrentLink(box)).toBe(true)
    expect(box.scrollTop).toBe(1062) // Posts at 1070, less the gap
  })

  it('does nothing without a current link or a list', () => {
    expect(revealCurrentLink(sidebar({ sections: [SITE_AUDIT] }))).toBe(false)
    expect(revealCurrentLink(null)).toBe(false)
  })
})
