import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const api = vi.hoisted(() => ({ getVideo: vi.fn(), createVideo: vi.fn() }))
vi.mock('@/services/weeklyTasksService', () => ({ default: api, weeklyTasksService: api }))
vi.mock('@/lib/apiService', () => ({ default: {} }))

import WeeklyVideoPanel from './WeeklyVideoPanel'

const wrap = (ui) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}
const video = (v) => ({ success: true, video: { status: null, progress: 0, step: null, videoUrl: null, stale: false, error: null, ...v } })

describe('WeeklyVideoPanel', () => {
  beforeEach(() => { vi.clearAllMocks() })
  afterEach(cleanup)

  it('starts the video by itself when there is none (once), and shows progress', async () => {
    api.getVideo.mockResolvedValue(video({ status: null }))
    api.createVideo.mockResolvedValue({ success: true, started: true, video: video({ status: 'PENDING', progress: 5, step: 'Sent to the video service' }).video })
    wrap(<WeeklyVideoPanel projectId="p1" />)
    await waitFor(() => expect(api.createVideo).toHaveBeenCalledWith('p1', false))
    expect(screen.queryByTestId('weekly-video-create')).toBeNull()
    expect(await screen.findByTestId('weekly-video-progress')).toBeTruthy()
    expect(screen.getByText('Sent to the video service')).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Video progress' }).getAttribute('aria-valuenow')).toBe('5')
    expect(api.createVideo).toHaveBeenCalledTimes(1)
  })

  it('plays a ready video and offers an update when the tasks changed', async () => {
    api.getVideo.mockResolvedValue(video({ status: 'RENDERED', videoUrl: 'http://x/videos/w.mp4', durationSeconds: 95, stale: true }))
    api.createVideo.mockResolvedValue({ success: true, started: true, video: video({ status: 'PENDING' }).video })
    wrap(<WeeklyVideoPanel projectId="p1" />)
    const player = await screen.findByTestId('weekly-video-player')
    expect(player.getAttribute('src')).toBe('http://x/videos/w.mp4')
    expect(screen.getByText(/1 min 35 s/)).toBeTruthy()
    expect(screen.getByText(/Your tasks changed since this video was made/)).toBeTruthy()
    fireEvent.click(screen.getByTestId('weekly-video-update'))
    await waitFor(() => expect(api.createVideo).toHaveBeenCalledWith('p1', true))
  })

  it('shows the failure reason with a retry', async () => {
    api.getVideo.mockResolvedValue(video({ status: 'FAILED', error: 'The video service is not running. Start it and try again.' }))
    wrap(<WeeklyVideoPanel projectId="p1" />)
    expect(await screen.findByText('The video service is not running. Start it and try again.')).toBeTruthy()
    expect(screen.getByTestId('weekly-video-create').textContent).toContain('Try again')
  })
})
