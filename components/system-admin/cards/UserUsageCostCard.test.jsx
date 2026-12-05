import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const state = { result: null, params: [] }
vi.mock('@/hooks/system-admin/aiUsage', () => ({
  useAiUsageSummary: (p) => { state.params.push(p); return state.result },
}))

import { UserUsageCostCard } from './UserUsageCostCard'

const ok = (data) => ({ data: { data }, isLoading: false, isError: false, refetch: () => {} })

describe('UserUsageCostCard', () => {
  beforeEach(() => { state.result = null; state.params = [] })

  it('shows total, Claude and DataForSEO cost for this user, and where it went', () => {
    state.result = ok({
      totalCost: 0.48, aiCost: 0.06, dataforseoCost: 0.42, aiCalls: 5, dataforseoCalls: 14, calls: 19, tokens: 44300, queries: 2, unpricedCalls: 0,
      byPurpose: [
        { purpose: 'dataforseo:dataforseo_labs/google/historical_rank_overview/live', calls: 1, cost: 0.1344 },
        { purpose: 'agent:step', calls: 5, cost: 0.06 },
      ],
    })
    render(<UserUsageCostCard userId="u1" />)
    expect(state.params.at(-1).userId).toBe('u1')
    expect(screen.getByText('$0.48')).toBeTruthy()
    expect(screen.getByText('$0.06', { selector: 'p' })).toBeTruthy()
    expect(screen.getByText('$0.42')).toBeTruthy()
    expect(screen.getByText('14 requests')).toBeTruthy()
    expect(screen.getByText(/5 calls · 44.3k tokens · 2 agent queries/)).toBeTruthy()
    expect(screen.getByText('DataForSEO · dataforseo_labs/google/historical_rank_overview/live')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '90d' }))
    expect(state.params.at(-1).to).toBeTruthy()
  })

  it('empty, loading and error states', () => {
    state.result = ok({ calls: 0, byPurpose: [] })
    const { rerender } = render(<UserUsageCostCard userId="u1" />)
    expect(screen.getByText(/No Claude or DataForSEO calls for this user/)).toBeTruthy()
    state.result = { data: undefined, isLoading: false, isError: true, error: new Error('boom'), refetch: () => {} }
    rerender(<UserUsageCostCard userId="u1" />)
    expect(screen.getByText(/Couldn.t load usage cost/)).toBeTruthy()
  })
})
