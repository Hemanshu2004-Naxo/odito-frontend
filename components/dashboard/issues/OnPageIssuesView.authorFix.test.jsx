import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'

vi.mock('next/link', () => ({ default: ({ href, children, ...p }) => <a href={href} {...p}>{children}</a> }))
vi.mock('@/hooks/useDashboardQueries', () => ({
  useIssueUrls: (projectId, code) => ({
    data: { data: code === 'author_photo' ? [{ url: 'https://a.com/post-1' }, { url: 'https://a.com/post-2' }] : [] },
    isLoading: false,
  }),
}))

import OnPageIssuesView from './OnPageIssuesView'
import RulesUpdatedNote from './RulesUpdatedNote'
import { buildIssueRows, filterIssueRows, whoLabel, pageIsAutoFixable } from './onPageModel'
import { PageHeaderProvider } from '@/components/layout/page-header-context'

const AGENT = new Set(['author_photo', 'heading_hierarchy_skipped', 'invalid_schema_type'])
const issues = [
  { issue_code: 'author_photo', title: 'Author photo missing', severity: 'medium', category: 'EEAT', pages_affected: 2, page_urls: ['https://a.com/post-1', 'https://a.com/post-2'] },
  { issue_code: 'heading_hierarchy_skipped', title: 'Heading levels skipped', severity: 'low', category: 'Content', pages_affected: 1, page_urls: ['https://a.com/post-1'] },
  { issue_code: 'invalid_schema_type', title: 'Invalid schema type', severity: 'medium', category: 'Schema', pages_affected: 1, page_urls: ['https://a.com/svc'] },
]
const overrides = {
  author_photo: { who: 'auto', autoPages: 1, totalPages: 2, reason: '1 of 2 pages use an editor Odito does not fix in this version.', pages: [{ url: 'https://a.com/post-1', supported: true }, { url: 'https://a.com/post-2', supported: false, reason: 'Built with Elementor: Odito fixes pages made with the block editor, the Classic editor or Divi.' }] },
  heading_hierarchy_skipped: { who: 'update', autoPages: 0, totalPages: 1, reason: 'Update Odito plugin to fix automatically: your site has version 1.7.0, this fix needs 1.10.1.', pages: [] },
  invalid_schema_type: { who: 'you', autoPages: 0, totalPages: 1, reason: 'With no SEO plugin, the page\'s schema comes from the theme or another plugin, so Odito cannot change it. See the steps.', pages: [] },
}
const setup = (props = {}) => {
  const onOpenIssue = vi.fn()
  const onFixWithAgent = vi.fn()
  render(
    <PageHeaderProvider>
      <OnPageIssuesView issues={issues} summary={{ total_pages_analyzed: 3 }} projectId="p" autoFixIds={new Set()} agentFixIds={AGENT}
        whoOverrides={overrides} onOpenIssue={onOpenIssue} onFixWithAgent={onFixWithAgent} {...props} />
    </PageHeaderProvider>
  )
  return { onOpenIssue, onFixWithAgent }
}
const rowOf = (title) => screen.getByText(title).closest('.border-t')

describe('Who fixes for the author & schema issues', () => {
  it('model: server answer wins; no answer yet shows "You", never Auto-fix', () => {
    const rows = buildIssueRows(issues, new Set(['author_photo']), { overrides: null, agentFixIds: AGENT })
    expect(rows.find((r) => r.code === 'author_photo').who).toBe('you')
    const withO = buildIssueRows(issues, new Set(), { overrides, agentFixIds: AGENT })
    expect(withO.map((r) => [r.code, r.who, r.whoLabel])).toEqual([
      ['author_photo', 'auto', 'Auto-fix (1 of 2 pages)'],
      ['heading_hierarchy_skipped', 'update', 'Update plugin'],
      ['invalid_schema_type', 'you', 'You'],
    ])
    expect(whoLabel('auto', { autoPages: 2, totalPages: 2 })).toBe('Auto-fix')
    const photo = withO[0]
    expect([pageIsAutoFixable(photo, 'https://a.com/post-1'), pageIsAutoFixable(photo, 'https://a.com/post-2')]).toEqual([true, false])
    // The "You" filter keeps "Update plugin" rows: until the plugin is updated, the owner does the fix.
    expect(filterIssueRows(withO, { who: 'you' }).map((r) => r.code)).toEqual(['heading_hierarchy_skipped', 'invalid_schema_type'])
  })

  it.each([['connect', 'Connect plugin'], ['update', 'Update plugin'], ['allow', 'Allow fixes'], ['offline', 'Plugin not answering']])(
    'plugin state "%s" is its own label and step, with the reason; the page check stays available', (who, label) => {
      const { onFixWithAgent } = setup({ whoOverrides: { ...overrides, invalid_schema_type: { who, autoPages: 0, totalPages: 1, reason: `Because ${who}.`, pages: [] } } })
      const row = rowOf('Invalid schema type')
      expect(within(row).getAllByText(label).length).toBeGreaterThan(0)
      expect(within(row).queryByText('See how')).toBeNull()
      expect(within(row).queryByText('You')).toBeNull()
      fireEvent.click(within(row).getByRole('button', { expanded: false }))
      expect(screen.getByText(new RegExp(`Because ${who}\\.`))).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Check these pages with AI' }))
      expect(onFixWithAgent).toHaveBeenCalledWith('invalid_schema_type')
    })

  it('"Fix with AI" opens the AI Agent for the issue (not the issue page)', () => {
    const { onOpenIssue, onFixWithAgent } = setup()
    const row = rowOf('Author photo missing')
    expect(within(row).getByText('Auto-fix (1 of 2 pages)')).toBeInTheDocument()
    fireEvent.click(within(row).getByRole('button', { name: 'Fix with AI' }))
    expect(onFixWithAgent).toHaveBeenCalledWith('author_photo')
    expect(onOpenIssue).not.toHaveBeenCalled()
  })

  it('mixed pages: Fix with AI on the supported page, See how (with the reason) asks the AI Agent about the other page only', () => {
    const { onOpenIssue, onFixWithAgent } = setup()
    fireEvent.click(within(rowOf('Author photo missing')).getByRole('button', { name: /Author photo missing/ }))
    expect(screen.getByText(/Built with Elementor/)).toBeInTheDocument()
    const fixButtons = screen.getAllByRole('button', { name: 'Fix with AI' })
    fireEvent.click(fixButtons[fixButtons.length - 1])
    expect(onFixWithAgent).toHaveBeenLastCalledWith('author_photo', ['https://a.com/post-1'])
    const other = screen.getByText(/Built with Elementor/).closest('div')
    const seeHow = within(other.parentElement).getByRole('link', { name: /See how to fix Author photo missing on \/post-2/ })
    const ask = decodeURIComponent(seeHow.getAttribute('href').split('?ask=')[1])
    expect(ask).toContain('Page: https://a.com/post-2')
    expect(ask).toContain('Look at this page only')
    expect(ask).not.toContain('https://a.com/post-1')
    expect(onOpenIssue).not.toHaveBeenCalled()
  })

  it('old plugin: "Update plugin" pill and a link to the update', () => {
    setup()
    const row = rowOf('Heading levels skipped')
    expect(within(row).getAllByText('Update plugin').length).toBeGreaterThan(0)
    const link = within(row).getByRole('link', { name: 'Update Odito plugin to fix automatically' })
    expect(link).toHaveAttribute('href', '/app/settings/profile')
  })

  it('out of scope: "You" + "See how" asks the AI Agent how to fix the issue (nothing is changed on the site)', () => {
    const { onOpenIssue, onFixWithAgent } = setup()
    const link = within(rowOf('Invalid schema type')).getByRole('link', { name: /See how to fix Invalid schema type/ })
    const ask = decodeURIComponent(link.getAttribute('href').split('?ask=')[1])
    expect(link.getAttribute('href')).toMatch(/^\/app\/agent\?ask=/)
    expect(ask).toContain('Help me fix this On-Page issue: "Invalid schema type"')
    expect(ask).toContain('I will make the change myself.')
    expect(onOpenIssue).not.toHaveBeenCalled()
    expect(onFixWithAgent).not.toHaveBeenCalled()
  })

  it('while the agent opens, the button says so; an error is shown', () => {
    setup({ agentFixState: { code: 'author_photo', pending: true, error: null } })
    expect(within(rowOf('Author photo missing')).getByRole('button', { name: 'Opening…' })).toBeDisabled()
  })

  it('an agent error is announced', () => {
    setup({ agentFixState: { code: 'author_photo', pending: false, error: "Couldn't open the AI Agent: try again." } })
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't open the AI Agent")
  })
})

describe('"Fix with AI" goes to the AI Agent only for issues it can fix (capability registry)', () => {
  const title = { issue_code: 'title_too_short', title: 'Page Title Too Short', issue_message: 'Title too short', severity: 'high', category: 'Content', pages_affected: 2, page_urls: ['https://a.com/x', 'https://a.com/y'] }
  const crumbs = { issue_code: 'breadcrumblist_schema', title: 'BreadcrumbList Schema Missing', severity: 'medium', category: 'Schema', pages_affected: 2, page_urls: ['https://a.com/x', 'https://a.com/y'] }
  const robots = { issue_code: 'noindex_tags', title: 'Noindex on key pages', severity: 'high', category: 'Technical', pages_affected: 1, page_urls: ['https://a.com/x'] }
  const mount = (props = {}, list = [title]) => {
    const onOpenIssue = vi.fn(); const onFixWithAgent = vi.fn()
    render(<PageHeaderProvider><OnPageIssuesView issues={list} summary={{ total_pages_analyzed: 3 }} projectId="p" autoFixIds={new Set(['title_too_short', 'breadcrumblist_schema', 'noindex_tags'])}
      agentIssueCodes={new Set(['title_too_short', 'breadcrumblist_schema'])} onOpenIssue={onOpenIssue} onFixWithAgent={onFixWithAgent} {...props} /></PageHeaderProvider>)
    return { onOpenIssue, onFixWithAgent }
  }

  it('the whole issue: the agent, never the old issue page', () => {
    const { onOpenIssue, onFixWithAgent } = mount()
    fireEvent.click(within(rowOf('Page Title Too Short')).getByRole('button', { name: 'Fix with AI' }))
    expect(onFixWithAgent).toHaveBeenCalledWith('title_too_short')
    expect(onOpenIssue).not.toHaveBeenCalled()
  })

  it('one page from "By page": the agent with that page', () => {
    const { onFixWithAgent } = mount()
    fireEvent.click(screen.getByRole('tab', { name: 'By page' }))
    fireEvent.click(screen.getAllByRole('button', { expanded: false })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Fix with AI' }))
    expect(onFixWithAgent).toHaveBeenCalledWith('title_too_short', [expect.stringMatching(/^https:\/\/a\.com\/[xy]$/)])
  })

  it('BreadcrumbList (site-wide) goes to the agent; robots (an issue-page fix the agent cannot make) says "Fix" and opens the issue', () => {
    const { onOpenIssue, onFixWithAgent } = mount({}, [crumbs, robots])
    fireEvent.click(within(rowOf('BreadcrumbList Schema Missing')).getByRole('button', { name: 'Fix with AI' }))
    expect(onFixWithAgent).toHaveBeenCalledWith('breadcrumblist_schema')
    const robotsRow = rowOf('Noindex on key pages')
    expect(within(robotsRow).queryByRole('button', { name: 'Fix with AI' })).toBeNull()
    fireEvent.click(within(robotsRow).getByRole('button', { name: 'Fix' }))
    expect(onOpenIssue).toHaveBeenCalledWith('noindex_tags')
    expect(onFixWithAgent).toHaveBeenCalledTimes(1)
  })

  it('capabilities not loaded yet: nothing is sent to the agent', () => {
    const { onOpenIssue, onFixWithAgent } = mount({ agentIssueCodes: null })
    fireEvent.click(within(rowOf('Page Title Too Short')).getByRole('button', { name: 'Fix' }))
    expect(onOpenIssue).toHaveBeenCalledWith('title_too_short')
    expect(onFixWithAgent).not.toHaveBeenCalled()
  })

  it('a screen without the agent handoff opens the issue', () => {
    const { onOpenIssue } = mount({ onFixWithAgent: null })
    fireEvent.click(within(rowOf('Page Title Too Short')).getByRole('button', { name: 'Fix' }))
    expect(onOpenIssue).toHaveBeenCalledWith('title_too_short')
  })
})

describe('Audit rules updated note', () => {
  const notice = { version: '2026-12-12.1', date: '2026-12-12', summary: 'Author checks now run only on posts.', pagesNeedingRecrawl: 0, pagesTotal: 3 }
  it('closes with the close button when dismissible', () => {
    const onDismiss = vi.fn()
    render(<RulesUpdatedNote notice={notice} onDismiss={onDismiss} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close the audit rules note' }))
    expect(onDismiss).toHaveBeenCalled()
  })
  it('no close button without a handler (other screens)', () => {
    render(<RulesUpdatedNote notice={notice} />)
    expect(screen.queryByRole('button', { name: 'Close the audit rules note' })).toBeNull()
  })
})
