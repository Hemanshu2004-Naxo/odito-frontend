import React from 'react'
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import PageKeywordRankings from './PageKeywordRankings'

const row = (keyword, position, change, extra = {}) => ({
  keyword, position, change, traffic: 120, volume: 720, difficulty: 12, intent: 'navigational', path: '/', ...extra,
})
const pdfData = (keywords) => ({ sections: { keywords } })

const SAMPLE = {
  available: true, location: 'India', totalCount: 74, top3: 5, rest4to10: 69, traffic: 1400,
  rows: [
    row('wowinfotech', 1, { kind: 'down', amount: 1 }, { traffic: 394 }),
    row('wow infotech', 1, { kind: 'new', amount: null }, { traffic: 175, volume: 320 }),
    row('android versions list', 4, { kind: 'up', amount: 3 }, { path: '/blog/evolution-of-android-versions', intent: 'informational', difficulty: 34, volume: 22200 }),
    row('near me software company', 8, { kind: 'new', amount: null }, { traffic: 7, volume: 590, difficulty: 24, intent: 'commercial' }),
    row('mobile app development pune', 6, { kind: 'same', amount: 0 }, { path: '/services/mobile-apps', difficulty: 58, intent: 'transactional' }),
    row('custom crm software', 9, { kind: 'unknown', amount: null }, { path: '/services/crm', difficulty: 72, intent: null, traffic: null }),
  ],
}

describe('PDF page: Keywords on Google Page 1', () => {
  it('renders the cards, rows and the "top N of M" note', () => {
    const html = renderToStaticMarkup(<PageKeywordRankings pdfData={pdfData(SAMPLE)} />)
    expect(html).toContain('Keywords on Google Page 1')
    expect(html).toContain('positions 1–10 on Google India')
    expect(html).toContain('wowinfotech')
    expect(html).toContain('/blog/evolution-of-android-versions')
    expect(html).toContain('NEW')
    expect(html).toContain('22.2K')
    expect(html).toContain('Showing the top 6 of 74 page-1 keywords')
    if (process.env.KW_PDF_PREVIEW) {
      // Optional visual check: write a standalone preview of the page.
      const fs = require('node:fs')
      fs.writeFileSync(process.env.KW_PDF_PREVIEW, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0a0a0f">${html}</body>`)
    }
  })

  it('15 two-line rows (the mapper maximum) fit on one A4 page', () => {
    const rows = Array.from({ length: 15 }, (_, i) => row(`keyword number ${i}`, 5, { kind: 'up', amount: 1 }, { path: `/page-${i}` }))
    const html = renderToStaticMarkup(<PageKeywordRankings pdfData={pdfData({ ...SAMPLE, rows })} />)
    expect((html.match(/<tr/g) || []).length).toBe(16)
    if (process.env.KW_PDF_PREVIEW_FULL) require('node:fs').writeFileSync(process.env.KW_PDF_PREVIEW_FULL, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0a0a0f">${html}</body>`)
  })

  it('shows the "none yet" message when the domain has no page-1 keywords', () => {
    const html = renderToStaticMarkup(<PageKeywordRankings pdfData={pdfData({ available: true, location: 'India', totalCount: 0, top3: 0, rest4to10: 0, traffic: 0, rows: [] })} />)
    expect(html).toContain('No page-1 keywords found on Google India yet')
  })

  it('renders nothing when the audit has no saved keywords', () => {
    expect(renderToStaticMarkup(<PageKeywordRankings pdfData={pdfData({ available: false })} />)).toBe('')
  })
})
