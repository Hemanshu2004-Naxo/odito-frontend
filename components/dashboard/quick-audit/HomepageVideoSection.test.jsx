import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, cleanup, act } from '@testing-library/react'

const api = vi.hoisted(() => ({
  getHomepageAuditVideoStatus: vi.fn(),
  generateHomepageAuditVideo: vi.fn(),
  request: vi.fn(),
}))
vi.mock('@/lib/apiService', () => ({ default: api }))

import HomepageVideoSection from './HomepageVideoSection'

/** The video starts by itself on the backend after Accessibility; the card waits for it instead of offering the button. */

const none = { success: true, data: { status: null, jobId: null } }
const pending = { success: true, data: { status: 'PENDING', jobId: 'job1' } }
const flush = async () => { await act(async () => { await Promise.resolve() }) }
const advance = async (ms) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms) }) }

let n = 0
const props = (extra = {}) => ({ auditId: `a${++n}`, auditKey: 'k', ...extra })

describe('HomepageVideoSection (automatic video)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    api.getHomepageAuditVideoStatus.mockReset()
    api.generateHomepageAuditVideo.mockReset()
    api.request.mockReset().mockResolvedValue({ success: true, data: { status: 'processing', progress: 10 } })
  })
  afterEach(() => { cleanup(); vi.useRealTimers() })

  it('while the audit runs: no Generate button, says the video is being prepared', async () => {
    api.getHomepageAuditVideoStatus.mockResolvedValue(none)
    render(<HomepageVideoSection {...props({ auditRunning: true })} />)
    await flush()
    expect(screen.queryByText(/Generate Video Report/)).not.toBeInTheDocument()
    expect(screen.getByText('Your video report is being prepared…')).toBeInTheDocument()
    expect(screen.getByText(/Starts by itself as soon as the audit finishes/)).toBeInTheDocument()
  })

  it('picks up the automatic render once the backend queues it, without a click', async () => {
    api.getHomepageAuditVideoStatus.mockResolvedValueOnce(none).mockResolvedValue(pending)
    const p = props({ auditRunning: true })
    const { rerender } = render(<HomepageVideoSection {...p} />)
    await flush()
    rerender(<HomepageVideoSection {...p} auditRunning={false} />)
    expect(screen.getByText(/Audit finished — queuing your video/)).toBeInTheDocument()
    await advance(4000)
    expect(screen.getByText('Narrated Video is being generated…')).toBeInTheDocument()
    expect(screen.getByText('Job: job1')).toBeInTheDocument()
    expect(api.generateHomepageAuditVideo).not.toHaveBeenCalled()
  })

  it('shows the player when the automatic video is already rendered', async () => {
    api.getHomepageAuditVideoStatus.mockResolvedValueOnce(none).mockResolvedValue({
      success: true, data: { status: 'RENDERED', jobId: 'job1', videoUrl: 'https://x.test/v.mp4', shareUrl: 'https://x.test/s' },
    })
    render(<HomepageVideoSection {...props({ auditRunning: true })} />)
    await flush()
    await advance(4000)
    expect(screen.getByText('✔ COMPLETED')).toBeInTheDocument()
  })

  it('an older audit with no video and nothing running: the Generate button is the fallback', async () => {
    api.getHomepageAuditVideoStatus.mockResolvedValue(none)
    render(<HomepageVideoSection {...props({ auditRunning: false })} />)
    await flush()
    expect(screen.getByText(/Generate Video Report/)).toBeInTheDocument()
  })

  it('stops waiting after Accessibility finished but no video was queued in time', async () => {
    api.getHomepageAuditVideoStatus.mockResolvedValue(none)
    const p = props({ auditRunning: true })
    const { rerender } = render(<HomepageVideoSection {...p} />)
    await flush()
    rerender(<HomepageVideoSection {...p} auditRunning={false} />)
    await advance(95_000)
    expect(screen.getByText(/Generate Video Report/)).toBeInTheDocument()
  })

  it('an audit that never finishes (page reloaded mid-audit) stops waiting after the cap', async () => {
    api.getHomepageAuditVideoStatus.mockResolvedValue(none)
    render(<HomepageVideoSection {...props({ auditRunning: true })} />)
    await flush()
    await advance(5 * 60_000 + 5000)
    expect(screen.getByText(/Generate Video Report/)).toBeInTheDocument()
  })

  it('a failed automatic render offers Retry', async () => {
    api.getHomepageAuditVideoStatus.mockResolvedValueOnce(none).mockResolvedValue({ success: true, data: { status: 'FAILED' } })
    render(<HomepageVideoSection {...props({ auditRunning: true })} />)
    await flush()
    await advance(4000)
    expect(screen.getByText(/Retry Video Generation/)).toBeInTheDocument()
  })
})
