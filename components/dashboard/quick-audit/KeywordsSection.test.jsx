import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react'

const api = vi.hoisted(() => ({ getHomepageAuditKeywords: vi.fn() }))
vi.mock('@/lib/apiService', () => ({ default: api }))

import KeywordsSection from './KeywordsSection'

const kw = (keyword, position, etv, extra = {}) => ({
  keyword, position, position_absolute: position, etv, search_volume: 720, keyword_difficulty: 12,
  intent: 'navigational', relative_url: '/', rank_changes_known: true, previous_position: position + 1, ...extra,
})
const payload = (items, metrics) => ({
  success: true,
  data: {
    target: 'wowinfotech.com',
    market: { location_name: 'India', language_name: 'English' },
    result: { totalCount: metrics?.count ?? items.length, metrics, items },
  },
})

let n = 0
const props = () => ({ auditId: `a${++n}`, auditKey: 'k', businessContext: { formattedAddress: 'Pune, Maharashtra, India' } })

describe('KeywordsSection (Quick Audit page-1 keywords, compact)', () => {
  beforeEach(() => api.getHomepageAuditKeywords.mockReset())
  afterEach(cleanup)

  it('shows one stats line and only the top 10 keywords', async () => {
    const items = Array.from({ length: 12 }, (_, i) => kw(`keyword ${i + 1}`, i + 1, 400 - i * 30, i === 2 ? { relative_url: '/blog/android' } : {}))
    api.getHomepageAuditKeywords.mockResolvedValue(payload(items, { count: 74, etv: 1400, pos_1: 2, pos_2_3: 3, pos_4_10: 69 }))
    const p = props()
    render(<KeywordsSection {...p} />)

    const list = await screen.findByRole('list', { name: 'Page 1 keywords' })
    expect(api.getHomepageAuditKeywords).toHaveBeenCalledWith(p.auditId, 'k', 'Pune, Maharashtra, India')
    const stats = screen.getByTestId('qa-keywords-stats')
    expect(stats).toHaveTextContent('74 keywords')
    expect(stats).toHaveTextContent('5 in top 3')
    expect(stats).toHaveTextContent('~1,400 visits / mo')
    expect(screen.getByText('· India')).toBeInTheDocument()

    // an older audit saved 12 rows: only the top 10 are shown, and there is no "show all"
    expect(within(list).getByText('keyword 10')).toBeInTheDocument()
    expect(within(list).queryByText('keyword 11')).not.toBeInTheDocument()
    expect(within(list).getByText('/blog/android')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /show all/i })).not.toBeInTheDocument()

    // the big table columns are gone
    expect(screen.queryByText('Difficulty')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('says so when the site has no page-1 keywords', async () => {
    api.getHomepageAuditKeywords.mockResolvedValue(payload([], null))
    render(<KeywordsSection {...props()} />)
    expect(await screen.findByText(/No page-1 keywords found in Google India yet/)).toBeInTheDocument()
  })

  it('shows an error with a retry that asks again', async () => {
    api.getHomepageAuditKeywords.mockRejectedValueOnce(new Error('Could not load keyword rankings. Please try again.'))
    api.getHomepageAuditKeywords.mockResolvedValueOnce(payload([kw('wowinfotech', 1, 394)], { count: 1, etv: 394, pos_1: 1, pos_2_3: 0, pos_4_10: 0 }))
    render(<KeywordsSection {...props()} />)
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }))
    expect(await screen.findByText('wowinfotech')).toBeInTheDocument()
    expect(api.getHomepageAuditKeywords).toHaveBeenCalledTimes(2)
  })
})
