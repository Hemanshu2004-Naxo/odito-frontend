import { describe, it, expect } from 'vitest'
import {
  buildIssueRows, severityStats, quickWin, filterIssueRows, categoriesOf, buildPageRows, filterPageRows,
  pageNameFromUrl, pathOf, normalizeSeverity, percentOf, agentRequestForIssue, AGENT_STEP_BY_STEP, AGENT_SITE_WIDE,
} from './onPageModel'

const issues = [
  { issue_code: 'images_missing_alt_text', title: 'Images missing alt text', severity: 'high', category: 'Images', pages_affected: 4, page_urls: ['https://a.com/', 'https://a.com/x', 'https://a.com/y', 'https://a.com/z'] },
  { issue_code: 'title_too_long', title: 'Page title too long', severity: 'medium', category: 'Meta tags', pages_affected: 2, page_urls: ['https://a.com/', 'https://a.com/x'] },
  { issue_code: 'thin_content', title: 'Thin content', severity: 'low', category: 'Content', pages_affected: 1, page_urls: ['https://a.com/z'] },
]
const auto = new Set(['images_missing_alt_text', 'title_too_long'])

describe('onPageModel', () => {
  const rows = buildIssueRows(issues, auto)

  it('normalizes severities, anything unknown is low', () => {
    expect(normalizeSeverity('critical')).toBe('high')
    expect(normalizeSeverity('warning')).toBe('medium')
    expect(normalizeSeverity('info')).toBe('low')
    expect(normalizeSeverity(undefined)).toBe('low')
  })

  it('sorts by pages affected and marks who fixes', () => {
    expect(rows.map((r) => r.code)).toEqual(['images_missing_alt_text', 'title_too_long', 'thin_content'])
    expect(rows.map((r) => r.who)).toEqual(['auto', 'auto', 'you'])
  })

  it('sums stats per severity', () => {
    const s = severityStats(rows, 5)
    expect(s.all).toEqual({ issues: 7, types: 3 })
    expect(s.high).toEqual({ issues: 4, types: 1 })
    expect(s.low).toEqual({ issues: 1, types: 1 })
  })

  it('quick win counts the top issues and how many are auto-fixable', () => {
    expect(quickWin(rows, 2)).toEqual({ count: 2, cleared: 6, total: 7, percent: 86, autoCount: 2 })
    expect(quickWin([], 5).percent).toBe(0)
  })

  it('filters by severity, category, who and search', () => {
    expect(filterIssueRows(rows, { severity: 'high' })).toHaveLength(1)
    expect(filterIssueRows(rows, { category: 'Content' })).toHaveLength(1)
    expect(filterIssueRows(rows, { who: 'you' }).map((r) => r.code)).toEqual(['thin_content'])
    expect(filterIssueRows(rows, { query: 'TITLE' }).map((r) => r.code)).toEqual(['title_too_long'])
    expect(categoriesOf(rows)).toEqual(['Content', 'Images', 'Meta tags'])
  })

  it('flips issue->pages into page->issues, worst page first', () => {
    const pages = buildPageRows(rows)
    expect(pages[0]).toMatchObject({ url: 'https://a.com/', high: 1, medium: 1, low: 0, total: 2 })
    expect(pages.map((p) => p.url)).toEqual(['https://a.com/', 'https://a.com/x', 'https://a.com/z', 'https://a.com/y'])
    expect(pages[0].issues.map((i) => i.code)).toEqual(['images_missing_alt_text', 'title_too_long'])
    expect(filterPageRows(pages, 'x')).toHaveLength(1)
  })

  it('names pages from their URL', () => {
    expect(pageNameFromUrl('https://a.com/')).toBe('Home')
    expect(pageNameFromUrl('https://a.com/eye-specialist-in-mumbai')).toBe('Eye Specialist In Mumbai')
    expect(pathOf('https://a.com/events?post_type=events')).toBe('/events?post_type=events')
  })

  it('percentOf is safe with no pages', () => {
    expect(percentOf(5, 0)).toBe(0)
    expect(percentOf(161, 161)).toBe(100)
  })
})

describe('agentRequestForIssue (Fix with AI -> the AI Agent)', () => {
  it('names the issue and its pages, asks to approve first, one page at a time', () => {
    const t = agentRequestForIssue({ title: 'Page Title Too Short', detail: 'Title too short: 25 characters (minimum: 30)', urls: ['https://a.com/', 'https://a.com/team/'], totalPages: 2 })
    expect(t).toContain('"Page Title Too Short" (Title too short: 25 characters (minimum: 30))')
    expect(t).toContain('Pages:\n• / (home page)\n• /team/')
    expect(t).toContain('so I can approve it before anything changes')
    expect(t).toContain(AGENT_STEP_BY_STEP)
  })
  it('one page: no step-by-step line; more pages than listed: "and N more"', () => {
    expect(agentRequestForIssue({ title: 'Missing H1', urls: ['https://a.com/x'], totalPages: 1 })).not.toContain(AGENT_STEP_BY_STEP)
    const many = Array.from({ length: 30 }, (_, i) => `https://a.com/page-${i}`)
    expect(agentRequestForIssue({ title: 'Missing H1', urls: many, totalPages: 30 })).toContain('• and 20 more')
  })
  it('a site-wide fix (BreadcrumbList) asks for ONE change for every page, never one at a time', () => {
    const t = agentRequestForIssue({ title: 'BreadcrumbList Schema Missing', urls: ['https://a.com/blockchain', 'https://a.com/blog'], totalPages: 5, scope: 'site' })
    expect(t).toContain(AGENT_SITE_WIDE)
    expect(t).not.toContain(AGENT_STEP_BY_STEP)
    expect(t).toContain('• and 3 more')
  })
  it('always fits the agent\'s 1,000-character limit', () => {
    const long = Array.from({ length: 10 }, (_, i) => `https://a.com/${'very-long-segment-'.repeat(8)}${i}`)
    const t = agentRequestForIssue({ title: 'Breadcrumb', detail: 'x'.repeat(300), urls: long, totalPages: 50 })
    expect(t.length).toBeLessThanOrEqual(1000)
    expect(t).toMatch(/• and \d+ more/)
  })
})
