import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('next/link', () => ({ default: ({ href, children, ...p }) => <a href={href} {...p}>{children}</a> }))
vi.mock('@/hooks/useDashboardQueries', () => ({
  useIssueUrls: () => ({ data: { data: [{ url: 'https://a.com/', issue_message: 'x' }] }, isLoading: false }),
}))

import OnPageIssuesView from './OnPageIssuesView'
import { PageHeaderProvider } from '@/components/layout/page-header-context'

// "Fix with AI" follows the registry PLUS the site's condition (GET /agent/capabilities -> site): never a dead end.
const org = { issue_code: 'organization_schema', title: 'Organization Schema Recommendations', issue_message: 'Organization schema missing recommended field: address', severity: 'low', category: 'Schema', pages_affected: 2, page_urls: ['https://a.com/', 'https://a.com/team'] }
const setup = (condition) => {
  const onFixWithAgent = vi.fn(); const onOpenIssue = vi.fn()
  render(
    <PageHeaderProvider>
      <OnPageIssuesView issues={[org]} summary={{ total_pages_analyzed: 5 }} projectId="p" autoFixIds={new Set(['organization_schema'])}
        onOpenIssue={onOpenIssue} onFixWithAgent={onFixWithAgent}
        agentIssueCodes={new Set(condition?.fixable === false ? [] : ['organization_schema'])}
        agentConditions={condition ? new Map([['organization_schema', condition]]) : null} />
    </PageHeaderProvider>
  )
  return { onFixWithAgent, onOpenIssue }
}

describe('On-Page: Organization schema button follows the site condition', () => {
  it('needs the owner\'s details: "Fix with AI" says so and opens the agent', () => {
    const { onFixWithAgent } = setup({ fixable: true, needsInput: true })
    const btn = screen.getByRole('button', { name: 'Fix with AI (needs your business details)' })
    expect(btn).toHaveTextContent('needs your details')
    fireEvent.click(btn)
    expect(onFixWithAgent).toHaveBeenCalledWith('organization_schema')
  })

  it('printed by the theme: no fix button; the open row shows the reason and numbered manual steps; "See how" only asks the AI Agent', () => {
    const { onFixWithAgent, onOpenIssue } = setup({ fixable: false, needsInput: false, reason: 'The Organization schema is printed by your theme or a code snippet, not by your SEO plugin, so Odito cannot change it.', manual: ['Find that JSON-LD block.', 'Add the address to it.'] })
    expect(screen.queryByRole('button', { name: /Fix with AI/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Fix$/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /See how to fix/ }).getAttribute('href')).toMatch(/^\/app\/agent\?ask=/)
    fireEvent.click(screen.getByRole('button', { expanded: false }))
    const steps = screen.getByTestId('manual-steps')
    expect(steps).toHaveTextContent('printed by your theme or a code snippet')
    expect(steps.querySelectorAll('li')).toHaveLength(2)
    expect(onFixWithAgent).not.toHaveBeenCalled()
    expect(onOpenIssue).not.toHaveBeenCalled()
  })

  it('no condition known (audited before sources were recorded): plain "Fix with AI"', () => {
    setup(null)
    expect(screen.getByRole('button', { name: 'Fix with AI' })).toBeInTheDocument()
  })
})
