import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import fs from 'fs'
import path from 'path'

const device = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../lib/pagespeed/__fixtures__/lh13-mobile.json'), 'utf8'))
let response
let status = { data: { scan_status: 'completed' } }
const invalidateQueries = vi.fn()

vi.mock('@/contexts/ProjectContext', () => ({ useProject: () => ({ activeProjectId: 'p1', isLoading: false }) }))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries, refetchQueries: vi.fn() }) }))
vi.mock('@/hooks/useDashboardQueries', () => ({
  usePageSpeedData: () => ({ data: response, isLoading: false }),
  usePageSpeedStatus: () => ({ data: status, isLoading: false }),
  usePageSpeedRescan: () => ({ mutate: vi.fn(), isPending: false }),
}))

import PageSpeedPageContent from './PageSpeedPageContent'
import { withPageHeader } from '@/test-utils/pageHeader'

beforeEach(() => {
  response = { success: true, data: { mobile: device, desktop: null, domain: 'asgeyehospital.com' } }
  status = { data: { scan_status: 'completed' } }
  invalidateQueries.mockClear()
  Element.prototype.scrollIntoView = vi.fn()
})

describe('PageSpeedPageContent explainer', () => {
  it('explains the score and lists the fix plan from real data', () => {
    render(<PageSpeedPageContent />)
    expect(screen.getByRole('heading', { name: `Why your mobile score is ${device.performance_score}` })).toBeTruthy()
    expect(screen.getByText(/Real Chrome visitors on this page fail/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Your fix plan' })).toBeTruthy()
    expect(screen.getByText('WORDPRESS + ELEMENTOR DETECTED')).toBeTruthy()
    expect(screen.queryByText(/traffic loss/i)).toBeNull()
    expect(screen.queryByText(/This result is from an older scan/)).toBeNull()
  })

  it('opens a fix with steps, WordPress steps and real evidence', () => {
    render(<PageSpeedPageContent />)
    const btn = screen.getByRole('button', { name: /Third-party services are slowing the page/ })
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    const item = btn.closest('.psx-item')
    expect(within(item).getByText('How to fix it')).toBeTruthy()
    expect(within(item).getByText('On WordPress + Elementor')).toBeTruthy()
    expect(within(item).getAllByRole('row').length).toBeGreaterThan(1)
  })

  it('metric row explains itself and jumps to its causes', () => {
    render(<PageSpeedPageContent />)
    const tbt = screen.getByRole('button', { name: /^TBT/ })
    fireEvent.click(tbt)
    expect(screen.getByText(/worth 30 of 100 points/)).toBeTruthy()
    const cause = screen.getAllByRole('button', { name: 'JavaScript keeps the phone busy' })[0]
    fireEvent.click(cause)
    const planBtn = document.querySelector('#psx-item-bootup-time > button')
    expect(planBtn.getAttribute('aria-expanded')).toBe('true')
  })

  it('shows the rescan notice for scans saved before this change', () => {
    const old = JSON.parse(JSON.stringify(device))
    delete old.audits; delete old.field_data; delete old.score_weights; delete old.lab_environment
    response = { success: true, data: { mobile: old, desktop: null, domain: 'asgeyehospital.com' } }
    render(<PageSpeedPageContent />)
    expect(screen.getByText(/This result is from an older scan/)).toBeTruthy()
    expect(screen.getByText(/Rescan to load real-visitor data/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: /Why your mobile score is/ })).toBeTruthy()
  })
})

describe('PageSpeedPageContent reference layout', () => {
  it('title, breadcrumb, the "home page" note and Re-test go to the shell header', () => {
    render(withPageHeader(<PageSpeedPageContent />))
    expect(screen.getByRole('heading', { level: 1, name: 'Performance' })).toBeTruthy()
    expect(screen.getByTestId('page-header-breadcrumb').textContent).toBe('Dashboard / SEO / Site audit')
    expect(screen.getByTestId('ps-meta').textContent).toMatch(/^Google PageSpeed \(Lighthouse\) · home page/)
    expect(screen.getByTestId('ps-retest').textContent).toBe('Re-test')
  })

  it('five key-number boxes: both device scores (the chosen one is "Showing"), both LCPs and the Core Web Vitals verdict; a device with no scan is N/A', () => {
    render(withPageHeader(<PageSpeedPageContent />))
    expect(screen.getByTestId('ps-kpis').children).toHaveLength(5)
    const mob = screen.getByTestId('ps-kpi-mobile')
    expect(mob.textContent).toContain(String(Math.round(device.performance_score)))
    expect(mob.getAttribute('aria-pressed')).toBe('true')
    expect(mob.textContent).toContain('Showing')
    expect(screen.getByTestId('ps-kpi-desktop').textContent).toMatch(/Desktop scoreN\/ANot scanned/)
    expect(screen.getByTestId('ps-kpi-lcp-desktop').textContent).toMatch(/N\/A/)
    expect(screen.getByTestId('ps-kpi-cwv').textContent).toMatch(/Core Web Vitals(Passed|Failed|N\/A)Mobile/)
  })

  it('Core Web Vitals meters and the mobile-vs-desktop table read the stored scan', () => {
    render(withPageHeader(<PageSpeedPageContent />))
    for (const k of ['lcp', 'tbt', 'cls']) expect(screen.getByTestId(`ps-cwv-${k}`)).toBeTruthy()
    expect(screen.getByTestId('ps-cwv-verdict').textContent).toMatch(/Passed|Not passed|Not enough data/)
    expect(screen.getByTestId('ps-cmp-lcp-mobile').textContent).toMatch(/\d/)
    expect(screen.getByTestId('ps-cmp-lcp-desktop').textContent).toBe('N/A') // never 0
  })
})


describe('PageSpeedPageContent first scan', () => {
  const empty = { success: true, data: { mobile: null, desktop: null, summary: {} } }

  it('a first scan still running shows progress, not "No PageSpeed results found"', () => {
    response = empty
    status = { data: { scan_status: 'running', is_running: true } }
    render(withPageHeader(<PageSpeedPageContent />))
    expect(screen.getByText('PageSpeed scan in progress…')).toBeTruthy()
    expect(screen.queryByText('No PageSpeed results found')).toBeNull()
    expect(screen.getByTestId('ps-retest').textContent).toBe('Testing…')
  })

  it('no scan at all shows the empty state with Run PageSpeed Scan', () => {
    response = empty
    status = { data: { scan_status: 'no_data' } }
    render(withPageHeader(<PageSpeedPageContent />))
    expect(screen.getByText('No PageSpeed results found')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Run PageSpeed Scan/ })).toBeTruthy()
  })

  it('reloads the saved results when the running scan finishes', () => {
    response = empty
    status = { data: { scan_status: 'running', is_running: true } }
    const { rerender } = render(<PageSpeedPageContent />)
    expect(invalidateQueries).not.toHaveBeenCalledWith({ queryKey: ['pagespeed', 'p1'] })
    status = { data: { scan_status: 'partial_success', is_running: false } }
    rerender(<PageSpeedPageContent />)
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['pagespeed', 'p1'] })
  })
})
