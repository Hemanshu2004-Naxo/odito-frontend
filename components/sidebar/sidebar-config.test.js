import { describe, it, expect } from 'vitest'
import * as sidebarConfig from './sidebar-config'
import { sidebarSections, primaryNavItems, getSidebarGroups, getPrimaryNavItems, bottomNavItems } from './sidebar-config'

const section = (id) => sidebarSections.find((s) => s.id === id)
const flat = (s) => s.items.map((i) => [i.label, i.href])

describe('sidebar config: top level (design reference)', () => {
  it('Dashboard first, then AI Agent (/app/agent exists since Phase 5)', () => {
    expect(primaryNavItems.map((i) => [i.label, i.href])).toEqual([
      ['Dashboard', '/app/dashboard'],
      ['AI Agent', '/app/agent'],
      ['This week', '/app/weekly'],
    ])
    expect(primaryNavItems[1]).toMatchObject({ badge: 'New' })
    expect(primaryNavItems[1].hidden).toBeFalsy()
    expect(getPrimaryNavItems().map((i) => i.label)).toEqual(['Dashboard', 'AI Agent', 'This week'])
  })

  it('groups in order: SEO, Social Media, Report, History; Leads stays hidden', () => {
    expect(getSidebarGroups().map((g) => g.label)).toEqual(['SEO', 'Social Media', 'Report', 'History'])
    expect(section('leads')?.hidden).toBe(true)
    expect(section('social-media')?.hidden).toBeFalsy()
  })

  it('SEO holds the five groups in reference order', () => {
    const seo = getSidebarGroups().find((g) => g.id === 'seo')
    expect(seo.sections.map((s) => s.label)).toEqual([
      'Site audit', 'Rankings & traffic', 'Off-page', 'AI search', 'Google data',
    ])
  })

  it('a standalone group keeps its items but drops the duplicate inner label', () => {
    const history = getSidebarGroups().find((g) => g.id === 'history')
    expect(history.sections).toHaveLength(1)
    expect(history.sections[0].label).toBeNull()
    expect(flat(history.sections[0])).toEqual([
      ['Optimization Center', '/app/history-logs'],
      ['Audit Analytics', '/app/analytics'],
      ['Audit Comparison', '/app/comparison'],
    ])
  })

  it('bottom: only Settings; the "Your 3-min video brief" card was removed', () => {
    expect(sidebarConfig.weeklyVideoCard).toBeUndefined()
    expect(bottomNavItems.find((i) => i.id === 'settings').href).toBe('/app/settings')
  })
})

describe('sidebar config: the SEO groups', () => {
  it('Site audit: On-Page, Technical, Accessibility, Performance', () => {
    expect(flat(section('site-audit'))).toEqual([
      ['On-Page', '/app/onpage'],
      ['Technical', '/app/technicalchecks'],
      ['Accessibility', '/app/accessibility'],
      ['Performance', '/app/pagespeed'],
    ])
  })

  it('Rankings & traffic: Keyword ranking is /app/keywords, All keywords is its own item', () => {
    expect(flat(section('domain-overview'))).toEqual([
      ['Domain overview', '/app/domain-overview'],
      ['Traffic', '/app/traffic-history'],
      ['Keyword ranking', '/app/keywords'],
      ['All keywords', '/app/organic-keywords'],
      ['Competitors', '/app/competitors'],
    ])
  })

  it('Off-page: five backlink pages on their unchanged routes, flagged New', () => {
    expect(section('off-page').isNew).toBe(true)
    expect(flat(section('off-page'))).toEqual([
      ['Backlink overview', '/app/backlinks/overview'],
      ['Backlinks', '/app/backlinks/list'],
      ['Anchors', '/app/backlinks/anchors'],
      ['Linking sites', '/app/referring-domains'],
      ['Top linked pages', '/app/backlinks/top-pages'],
    ])
  })

  it('AI search: AI Visibility (its sub-pages indented under it), AEO, AISO, GEO', () => {
    const items = section('ai-search').items
    expect(items.map((i) => [i.label, i.href])).toEqual([
      ['AI Visibility', '/app/google-ai-overview'],
      ['AEO', '/app/aeo-hub'],
      ['AISO', '/app/aiso'],
      ['GEO', '/app/geo-hub'],
    ])
    expect(items[0].children.map((c) => [c.label, c.href])).toEqual([
      ['Questions', '/app/google-ai-overview/questions'],
      ['Answers & citations', '/app/google-ai-overview/results'],
      ['History', '/app/google-ai-overview/history'],
    ])
  })

  it('Google data: Search Console, Analytics, Business Profile › Reviews, Posts', () => {
    const items = section('google-data').items
    expect(items.map((i) => i.label)).toEqual(['Search Console', 'Analytics', 'Business Profile'])
    expect(items[2].children.map((c) => [c.label, c.href])).toEqual([
      ['Reviews', '/app/google-visibility/business-profile/reviews'],
      ['Posts', '/app/google-visibility/business-profile/posts'],
    ])
  })

  it('every item has an icon (for the collapsed rail), and ids and hrefs are unique', () => {
    const items = [...primaryNavItems, ...sidebarSections.flatMap((s) => s.items)]
    for (const i of items) expect(i.icon, i.id).toBeTruthy()
    const sids = sidebarSections.map((s) => s.id)
    expect(new Set(sids).size).toBe(sids.length)
    const all = items.flatMap((i) => [i, ...(i.children ?? [])])
    expect(new Set(all.map((i) => i.id)).size).toBe(all.length)
    expect(new Set(all.map((i) => i.href)).size).toBe(all.length)
  })
})
