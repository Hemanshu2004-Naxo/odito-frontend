import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import apiService from '@/lib/apiService'

vi.mock('@/lib/apiService', () => ({ default: { getAuthorSchemaFix: vi.fn(), getAuthorSchemaFixes: vi.fn() } }))
vi.mock('@/components/dashboard/issues/AuthorSchemaFixPanel', () => ({
  default: ({ projectId, task }) => <div data-testid="panel">{projectId}:{task._id}:{task.issueKey}</div>,
}))
import AuthorFixCards from './AuthorFixCards'

const fix = { issueCode: 'author_photo', pages: [{ url: 'https://a.com/blog/one', taskId: 't1' }, { url: 'https://a.com/', taskId: 't2' }] }
// The server's newest plan per task (null = never previewed). pageStatus is the server's one status per page.
// Both the single-task GET and the batched GET (the cards ask for every page at once) answer from the same map.
const plansBy = (map) => {
  apiService.getAuthorSchemaFix.mockImplementation(async (taskId) => ({ success: true, data: { plan: map[taskId] ?? null } }))
  apiService.getAuthorSchemaFixes.mockImplementation(async (ids) => ({ success: true, data: { results: Object.fromEntries(ids.map((id) => [id, { plan: map[id] ?? null }])) } }))
}
const wrap = (ui) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)

beforeEach(() => { vi.clearAllMocks(); plansBy({}) })

describe('AuthorFixCards (Fix with AI chat)', () => {
  it('loads every page\'s plan in ONE request (no per-page GET)', async () => {
    const four = { issueCode: 'article_schema', pages: ['a', 'b', 'c', 'd'].map((p) => ({ url: `https://x.com/${p}`, taskId: p })) }
    plansBy({ b: { id: 'pb', status: 'previewed', pageStatus: 'ready', changeCount: 1, issues: [] } })
    wrap(<AuthorFixCards projectId="p1" fix={four} />)
    expect(await screen.findByText('Review fixes: 4 pages · 1 ready to apply · 3 not checked yet')).toBeInTheDocument()
    expect(apiService.getAuthorSchemaFixes).toHaveBeenCalledTimes(1)
    expect(apiService.getAuthorSchemaFixes).toHaveBeenCalledWith(['a', 'b', 'c', 'd'])
    expect(apiService.getAuthorSchemaFix).not.toHaveBeenCalled()
  })

  it('a task the batch could not load fails alone, with the server\'s message', async () => {
    apiService.getAuthorSchemaFixes.mockResolvedValue({ success: true, data: { results: { t1: { plan: { id: 'p', status: 'previewed', pageStatus: 'ready', changeCount: 1, issues: [] } }, t2: { error: { status: 404, message: 'Task not found' } } } } })
    wrap(<AuthorFixCards projectId="p1" fix={fix} />)
    expect(await screen.findByText('Review fixes: 2 pages · 1 ready to apply')).toBeInTheDocument()
    expect(screen.queryByTestId('fix-row-status-t2')).toBeNull()
  })

  it('one card per page; the first is open with the real fix panel for its task', async () => {
    wrap(<AuthorFixCards projectId="p1" fix={fix} />)
    expect(await screen.findByText('Review fixes: 2 pages · 2 not checked yet')).toBeInTheDocument()
    expect(screen.getAllByTestId('panel').map((n) => n.textContent)).toEqual(['p1:t1:author_photo'])
    fireEvent.click(screen.getByRole('button', { name: /Home page/ }))
    expect(screen.getAllByTestId('panel').map((n) => n.textContent)).toEqual(['p1:t1:author_photo', 'p1:t2:author_photo'])
    expect(screen.getByRole('button', { name: /\/blog\/one/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('heading and rows use each page\'s one status: "Ready to apply" only for a ready page', async () => {
    const four = { issueCode: 'article_schema', pages: ['landing', 'shop', 'team', 'services'].map((p) => ({ url: `https://naxonify.com/${p}`, taskId: p })) }
    plansBy({
      landing: { id: 'a', status: 'previewed', pageStatus: 'no_changes', pageStatusReason: 'Not an article page.', changeCount: 0, issues: [] },
      shop: { id: 'b', status: 'previewed', pageStatus: 'ready', changeCount: 1, issues: [] },
    })
    wrap(<AuthorFixCards projectId="p1" fix={four} />)
    expect(await screen.findByText('Review fixes: 4 pages · 1 ready to apply · 1 no changes needed · 2 not checked yet')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('fix-row-status-landing')).toHaveTextContent('No changes needed'))
    expect(screen.getByTestId('fix-row-status-shop')).toHaveTextContent('Ready to apply')
    expect(screen.getByTestId('fix-row-status-team')).toHaveTextContent('Not checked yet')
    expect(screen.getAllByText('Ready to apply')).toHaveLength(1)
  })

  it('renders nothing without pages', () => {
    const { container } = wrap(<AuthorFixCards projectId="p1" fix={{ issueCode: 'x', pages: [] }} />)
    expect(container).toBeEmptyDOMElement()
  })
})
