import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/components/system-admin/shared/AdminPageHeaderContext', () => ({ useAdminPageHeader: () => ({ setHeader: () => {} }) }))

const state = { summary: null, users: null, runs: null, run: null, calls: null, filters: null, callParams: [], summaryParams: [] }
const q = (v) => v || { data: undefined, isLoading: true, isError: false, refetch: () => {} }
vi.mock('@/hooks/system-admin/aiUsage', () => ({
  useAiUsageSummary: (p) => { state.summaryParams.push(p); return q(state.summary) },
  useAiUsageCalls: (p) => { state.callParams.push(p); return state.calls || { data: undefined, isLoading: false, isError: false, refetch: () => {} } },
  useAiUsageFilters: () => state.filters || { data: undefined, isLoading: false, isError: false },
  useAiUsageUsers: () => q(state.users),
  useAiUsageRuns: (_p, { enabled }) => (enabled ? q(state.runs) : { data: undefined, isLoading: false, isError: false }),
  useAiUsageRun: (id) => (id ? q(state.run) : { data: undefined, isLoading: false, isError: false }),
}))

import Page from './page'

const ok = (data) => ({ data: { data }, isLoading: false, isError: false, refetch: () => {} })
const SUMMARY = {
  totalCost: 1.2345, aiCost: 1.2, dataforseoCost: 0.0345, aiCalls: 7, dataforseoCalls: 2, queries: 3, calls: 9, tokens: 12400, avgCostPerQuery: 0.0042, unpricedCalls: 0,
  tokenBreakdown: { input: 4000, output: 400, cacheRead: 8000, cacheWrite: 0 },
  byModel: [{ model: 'claude-sonnet-5-5', calls: 9, tokens: 12400, cost: 1.2345 }],
  byPurpose: [], byDay: [{ date: '2026-12-03', cost: 1.2345, calls: 9 }],
}
const USERS = { users: [{ userId: 'u1', email: 'alice@example.test', name: 'Alice A', queries: 3, calls: 9, tokens: 12400, cost: 1.2345, topModel: 'claude-sonnet-5-5', lastUsed: '2026-12-03T10:00:00Z' }], pagination: { page: 1, pages: 1, total: 1, limit: 20 } }
const RUNS = { runs: [{ runId: 'r1', createdAt: '2026-12-03T10:00:00Z', query: 'Fix the titles on my about page please', project: { domain: 'https://shop.example' }, model: 'claude-sonnet-5-5', steps: 2, calls: 3, tokens: 5000, cost: 0.0042, status: 'completed' }], pagination: { page: 1, pages: 1, total: 1, limit: 20 } }

describe('System Admin AI Usage page', () => {
  beforeEach(() => { state.summary = null; state.users = null; state.runs = null; state.run = null; state.calls = null; state.filters = null; state.callParams = []; state.summaryParams = [] })

  it('shows loading skeletons, then KPIs, the model table and users', () => {
    const { rerender } = render(<Page />)
    expect(screen.queryByText('Total cost')).toBeNull()
    state.summary = ok(SUMMARY); state.users = ok(USERS)
    rerender(<Page />)
    expect(screen.getByText('Total cost')).toBeTruthy()
    expect(screen.getAllByText('$1.23').length).toBeGreaterThan(0)
    expect(screen.getByText('$0.0042')).toBeTruthy() // avg cost per query, 4 decimals under a cent
    expect(screen.getByText('DataForSEO cost')).toBeTruthy()
    expect(screen.getByText('$0.03')).toBeTruthy() // DataForSEO cost, split from the $1.20 Claude cost
    expect(screen.getByText('$1.20')).toBeTruthy()
    expect(screen.getAllByText('12.4k').length).toBeGreaterThan(0)
    expect(screen.getByText('Cost by model')).toBeTruthy()
    expect(screen.getByText('Alice A')).toBeTruthy()
  })

  it('clicking a user shows their queries; clicking a query opens the per-call slide-over', () => {
    state.summary = ok(SUMMARY); state.users = ok(USERS); state.runs = ok(RUNS)
    state.run = ok({ run: { query: 'Fix the titles on my about page please', status: 'completed', model: 'claude-sonnet-5-5', costEstimate: { usd: 0.0042 } }, totals: { calls: 1, tokens: 5000, cost: 0.0042 },
      calls: [{ index: 1, id: 'c1', purpose: 'agent:step', step: 1, attempt: 1, model: 'claude-sonnet-5-5', inputTokens: 4000, outputTokens: 1000, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: 0.0042, requestId: 'req_abc', error: null }] })
    render(<Page />)
    fireEvent.click(screen.getByText('Alice A'))
    expect(screen.getByText(/Queries — Alice A/)).toBeTruthy()
    const queryCell = screen.getAllByText('Fix the titles on my about page please')[0]
    fireEvent.click(queryCell.closest('tr'))
    expect(screen.getByText('Run cost breakdown')).toBeTruthy()
    expect(screen.getByText('req_abc')).toBeTruthy()
    expect(screen.getByText('agent:step')).toBeTruthy()
  })

  it('empty and error states', () => {
    state.summary = { data: undefined, isLoading: false, isError: true, error: new Error('boom'), refetch: () => {} }
    state.users = ok({ users: [], pagination: { page: 1, pages: 1, total: 0, limit: 20 } })
    render(<Page />)
    expect(screen.getByText("Couldn't load AI usage")).toBeTruthy()
    expect(screen.getByText('No AI usage in the selected range.')).toBeTruthy()
  })

  it('a custom range over 90 days shows the error instead of querying', () => {
    state.summary = ok(SUMMARY); state.users = ok(USERS)
    render(<Page />)
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }))
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-01-01' } })
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2026-06-01' } })
    expect(screen.getAllByText('The range can be at most 90 days.').length).toBeGreaterThan(0)
  })

  it('lists DataForSEO and background calls, and the type filter + clicking a user narrow them', () => {
    state.summary = ok(SUMMARY)
    state.users = ok({ users: [...USERS.users, { userId: null, email: null, name: null, queries: 0, calls: 2, tokens: 0, cost: 0.03, topModel: null, lastUsed: '2026-12-03T11:00:00Z' }], pagination: { page: 1, pages: 1, total: 2, limit: 20 } })
    state.calls = ok({
      totals: { calls: 2, cost: 0.0442, tokens: 0 },
      calls: [
        { id: 'c1', createdAt: '2026-12-03T11:00:00Z', type: 'dataforseo', purpose: 'dataforseo:backlinks/summary/live', endpoint: 'backlinks/summary/live', model: null, userId: 'u1', userName: 'Alice A', userFromProject: true, project: 'https://shop.example', runId: null, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: 0.0242, error: null },
        { id: 'c2', createdAt: '2026-12-03T10:00:00Z', type: 'dataforseo', purpose: 'dataforseo:serp/google/organic/task_post', endpoint: 'serp/google/organic/task_post', model: null, userId: null, project: null, runId: null, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: 0.02, error: 'DFS_40501' },
      ],
      pagination: { page: 1, pages: 1, total: 2, limit: 25 },
    })
    render(<Page />)
    expect(screen.getByText('backlinks/summary/live')).toBeTruthy()
    expect(screen.getByText('project owner (background)')).toBeTruthy()
    expect(screen.getByText('DFS_40501')).toBeTruthy()
    expect(screen.getByText('2 calls · $0.04')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'DataForSEO' }))
    expect(state.summaryParams.at(-1).type).toBe('dataforseo')
    expect(state.callParams.at(-1).type).toBe('dataforseo')

    fireEvent.click(screen.getByText('Background / no user'))
    expect(state.callParams.at(-1).userId).toBe('none')
    expect(screen.getByText(/User: Background/)).toBeTruthy()
    expect(screen.queryByText(/Queries —/)).toBeNull()
  })
})
