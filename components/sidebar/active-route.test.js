import { describe, it, expect } from 'vitest'
import { matchesHref, isItemCurrent, currentHref } from './active-route'

describe('active-route', () => {
  it('matchesHref: exact or a path segment below, never a sibling prefix', () => {
    expect(matchesHref('/app/backlinks/list', '/app/backlinks/list')).toBe(true)
    expect(matchesHref('/app/settings/profile', '/app/settings')).toBe(true)
    expect(matchesHref('/app/settings-old', '/app/settings')).toBe(false)
    expect(matchesHref(null, '/app')).toBe(false)
  })

  it('isItemCurrent: a parent is not current while a child is', () => {
    const item = { href: '/a', children: [{ href: '/a/b' }] }
    expect(isItemCurrent('/a', item)).toBe(true)
    expect(isItemCurrent('/a/b', item)).toBe(false)
    expect(isItemCurrent('/a/c', item)).toBe(true)
  })

  it('currentHref: exact first, else the longest prefix, else null', () => {
    const hrefs = ['/app/google-ai-overview', '/app/google-ai-overview/questions']
    expect(currentHref('/app/google-ai-overview', hrefs)).toBe('/app/google-ai-overview')
    expect(currentHref('/app/google-ai-overview/questions/x', hrefs)).toBe('/app/google-ai-overview/questions')
    expect(currentHref('/app/dashboard', hrefs)).toBeNull()
  })
})
