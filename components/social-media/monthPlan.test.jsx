import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { screen, waitFor, fireEvent, within } from '@testing-library/react'
import { renderWithClient, apiError } from '@/test-utils/socialMediaAI'
import { scaleMix, defaultMix, describeMix, describePillars, similarityText, shortDate, languagesOf, linesOf } from '@/lib/socialMedia/monthPlan'

const api = vi.hoisted(() => ({
  getSocialMonthPlan: vi.fn(), previewSocialMonthPlan: vi.fn(), startSocialMonthPlan: vi.fn(),
  updateSocialMonthPlanRow: vi.fn(), approveSocialMonthPlan: vi.fn(), updateSocialCalendarSettings: vi.fn(),
  writeSocialMonthPlanPosts: vi.fn(), resumeSocialContentCalendar: vi.fn(),
}))
vi.mock('@/lib/apiService', () => ({ default: api }))
vi.mock('next/link', async () => (await import('@/test-utils/socialMediaAI')).nextLinkMock())

import { MonthPlanSection } from './MonthPlanSection'
import ActionToaster from '@/components/ui/action-toaster'

const FORMATS = ['static_post', 'carousel']
const row = (slot, extra = {}) => ({
  slot, date: `2027-02-${String(1 + slot * 2).padStart(2, '0')}`, weekday: 'monday', postTime: '18:00', timeBasis: 'starting_estimate',
  format: FORMATS[slot % 2], pillar: ['Educate', 'Trust'][slot % 2], platforms: ['instagram'], occasion: null,
  funnel: 'tofu', topic: `Topic number ${slot + 1}`, objective: 'engagement', primaryKpi: 'saves', hookIdea: `Hook ${slot + 1}`,
  audienceRef: 'Young families', personaId: null, offerRef: null, similarTo: [], warnings: [], ...extra,
})
const plan = (extra = {}) => ({
  id: 'plan-1', version: 1, status: 'review',
  request: { startDate: '2027-02-01', endDate: '2027-02-28', timezone: 'Asia/Kolkata', platforms: ['instagram'], offers: [], keyDates: [] },
  rows: Array.from({ length: 12 }, (_, i) => row(i, i === 11 ? { similarTo: [{ otherSlot: 0, otherTopic: 'Topic number 1', priorDate: null, score: 0.7 }] } : {})),
  summary: { formatCounts: { static_post: 6, carousel: 6 }, pillarDistribution: [{ pillar: 'Educate', plannedCount: 6 }, { pillar: 'Trust', plannedCount: 6 }], adjacentSameFormat: 0, unplacedKeyDates: [] },
  warnings: [], generation: { attempts: 2, repaired: true, error: null }, approvedAt: null, postDetailsAvailable: false, ...extra,
})
const state = (extra = {}) => ({
  enabled: true, hasStrategy: true, strategyPlatforms: ['instagram', 'facebook'], audiences: ['Young families'],
  settings: { timezone: 'Asia/Kolkata', captionLanguages: ['en'], complianceLimits: [] },
  defaults: { postsPerWeek: 3 }, options: { kpisByObjective: { awareness: ['reach', 'views'], engagement: ['comments', 'shares', 'saves'] } },
  plan: plan(), ...extra,
})

beforeEach(() => {
  vi.clearAllMocks()
  api.previewSocialMonthPlan.mockImplementation(async (_p, choices) => ({ success: true, data: { request: { ...choices, startDate: choices.startDate, endDate: '2027-02-28', timezone: choices.timezone, totalPosts: 12 }, formatCounts: {}, pillarDistribution: [{ pillar: 'Educate', plannedCount: 6 }], unplacedKeyDates: [], postTime: '18:00' } }))
})

describe('month plan helpers', () => {
  it('mix defaults and scaling match the server rule', () => {
    expect(defaultMix()).toEqual({ static_post: 6, carousel: 6 })
    expect(scaleMix(defaultMix(), 13)).toEqual({ static_post: 7, carousel: 6 })
    expect(scaleMix(defaultMix(), 8)).toEqual({ static_post: 4, carousel: 4 })
    expect(describeMix({ static_post: 6, carousel: 6 })).toBe('Statics 6 / Carousels 6')
    expect(describePillars([{ pillar: 'A', plannedCount: 5 }, { pillar: 'B', plannedCount: 0 }])).toBe('A 5')
  })
  it('labels', () => {
    expect(shortDate('2027-02-01')).toMatch(/Mon 1 Feb/)
    expect(similarityText({ similarTo: [{ otherSlot: null, otherTopic: 'X', priorDate: '2027-01-20' }] })[0]).toMatch(/Close to a post on .*20 Jan/)
    expect(languagesOf('en, MR  hi')).toEqual(['en', 'mr', 'hi'])
    expect(linesOf('a\n\n b \na')).toEqual(['a', 'b'])
  })
})

describe('MonthPlanSection', () => {
  it('flag off: says so and shows nothing else', async () => {
    api.getSocialMonthPlan.mockResolvedValue({ success: true, data: { enabled: false } })
    renderWithClient(<MonthPlanSection projectId="p1" />)
    expect(await screen.findByTestId('mp-disabled')).toBeInTheDocument()
    expect(api.previewSocialMonthPlan).not.toHaveBeenCalled()
  })

  it('review: 12 rows, the real counts, estimate times and the similarity flag', async () => {
    api.getSocialMonthPlan.mockResolvedValue({ success: true, data: state() })
    renderWithClient(<MonthPlanSection projectId="p1" />)
    expect(await screen.findByTestId('mp-review')).toBeInTheDocument()
    expect(within(screen.getByTestId('mp-table')).getAllByRole('row')).toHaveLength(13)
    expect(screen.getByTestId('mp-counts')).toHaveTextContent('12 posts · Statics 6 / Carousels 6')
    expect(screen.getByTestId('mp-pillars')).toHaveTextContent('Educate 6 / Trust 6')
    expect(screen.getByTestId('mp-row-0')).toHaveTextContent('18:00 · estimate')
    expect(screen.getByTestId('mp-similar-11')).toHaveTextContent('Close to post 1')
    expect(screen.getByTestId('mp-warnings')).toHaveTextContent('1 post is close to another topic')
  })

  it('edits a topic and a format through the API; a refused change is put back and the toast says why, with Retry', async () => {
    api.getSocialMonthPlan.mockResolvedValue({ success: true, data: state() })
    const edited = plan(); edited.rows[2] = row(2, { topic: 'A new topic here' })
    api.updateSocialMonthPlanRow.mockResolvedValueOnce({ success: true, data: edited })
    renderWithClient(<><MonthPlanSection projectId="p1" /><ActionToaster /></>)
    fireEvent.click(await screen.findByTestId('mp-edit-2'))
    fireEvent.change(screen.getByTestId('mp-topic-input-2'), { target: { value: 'A new topic here' } })
    api.getSocialMonthPlan.mockResolvedValue({ success: true, data: state({ plan: edited }) }) // what the server holds after the save
    fireEvent.click(screen.getByTestId('mp-save-2'))
    await waitFor(() => expect(api.updateSocialMonthPlanRow).toHaveBeenCalledWith('p1', 'plan-1', 2, { topic: 'A new topic here' }))
    expect(await screen.findByTestId('mp-topic-2')).toHaveTextContent('A new topic here')

    api.updateSocialMonthPlanRow.mockRejectedValueOnce(apiError('"cheap" is on your list of phrases never to use.', { code: 'PROHIBITED_PHRASE' }))
    expect(within(screen.getByTestId('mp-format-1')).queryByRole('option', { name: 'Reel' })).toBeNull()
    fireEvent.change(screen.getByTestId('mp-format-1'), { target: { value: 'static_post' } })
    await waitFor(() => expect(api.updateSocialMonthPlanRow).toHaveBeenLastCalledWith('p1', 'plan-1', 1, { format: 'static_post' }))
    expect(await screen.findByText(/never to use/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(screen.getByTestId('mp-format-1')).toHaveValue('carousel')
  })

  it('approve: calls the API and then offers "Write the posts"', async () => {
    api.getSocialMonthPlan.mockResolvedValue({ success: true, data: state() })
    api.approveSocialMonthPlan.mockResolvedValue({ success: true, data: plan({ status: 'approved', approvedAt: '2027-01-10T09:00:00Z' }) })
    renderWithClient(<MonthPlanSection projectId="p1" />)
    fireEvent.click(await screen.findByTestId('mp-approve'))
    await waitFor(() => expect(api.approveSocialMonthPlan).toHaveBeenCalledWith('p1', 'plan-1'))
    expect(await screen.findByTestId('mp-next')).toHaveTextContent('One AI call per post')
    expect(screen.getByTestId('mp-write-posts')).toHaveTextContent('Write the posts')
    expect(screen.queryByTestId('mp-edit-0')).not.toBeInTheDocument()
  })

  it('form: no Reels question, default 6/6; submit saves settings then starts', async () => {
    api.getSocialMonthPlan.mockResolvedValue({ success: true, data: state({ plan: null }) })
    api.updateSocialCalendarSettings.mockResolvedValue({ success: true, data: { timezone: 'Asia/Kolkata', captionLanguages: ['en', 'mr'], complianceLimits: [] } })
    api.startSocialMonthPlan.mockResolvedValue({ success: true, data: { alreadyRunning: false, plan: plan({ status: 'generating' }) } })
    renderWithClient(<MonthPlanSection projectId="p1" />)
    expect(await screen.findByTestId('month-plan-form')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('mp-mix-total')).toHaveTextContent('12 of 12 posts'))
    expect(screen.queryByText(/Reels/)).toBeNull()
    expect(screen.queryByTestId('mp-mix-reel')).toBeNull()
    expect(screen.getByTestId('mp-mix-static_post')).toHaveTextContent('6')
    expect(screen.getByTestId('mp-mix-carousel')).toHaveTextContent('6')
    fireEvent.change(screen.getByTestId('mp-languages'), { target: { value: 'en, mr' } })
    await waitFor(() => expect(screen.getByTestId('mp-submit')).toBeEnabled())
    fireEvent.click(screen.getByTestId('mp-submit'))
    await waitFor(() => expect(api.startSocialMonthPlan).toHaveBeenCalled())
    expect(api.updateSocialCalendarSettings).toHaveBeenCalledWith('p1', { timezone: 'Asia/Kolkata', captionLanguages: ['en', 'mr'], complianceLimits: [] })
    const sent = api.startSocialMonthPlan.mock.calls[0][1]
    expect(sent).not.toHaveProperty('canFilmReels')
    expect(sent).toMatchObject({ formatMix: { static_post: 6, carousel: 6 }, timezone: 'Asia/Kolkata', postsPerWeek: 3, platforms: ['instagram'] })
  })

  it('write the posts: starts stage C, shows progress while writing, then links to the calendar', async () => {
    const approvedPlan = plan({ status: 'approved', approvedAt: '2027-01-10T09:00:00Z' })
    let posts = null
    api.getSocialMonthPlan.mockImplementation(async () => ({ success: true, data: state({ plan: approvedPlan, posts }) }))
    api.writeSocialMonthPlanPosts.mockImplementation(async () => {
      posts = { calendarId: 'c1', version: 2, status: 'generating', writtenPosts: 3, totalPosts: 12, canResume: false, failure: null }
      return { success: true, data: { started: true, alreadyStarted: false, posts } }
    })
    renderWithClient(<MonthPlanSection projectId="p1" />)
    fireEvent.click(await screen.findByTestId('mp-write-posts'))
    await waitFor(() => expect(api.writeSocialMonthPlanPosts).toHaveBeenCalledWith('p1', 'plan-1'))
    expect(await screen.findByTestId('mp-writing')).toHaveTextContent('Writing posts: 3 of 12 done')
    posts = { ...posts, status: 'ready', writtenPosts: 12 }
    expect(await screen.findByTestId('mp-written', {}, { timeout: 4000 })).toHaveTextContent('All 12 posts are written')
    expect(screen.getByTestId('mp-open-calendar')).toHaveAttribute('href', '/app/social-media/content-calendar')
  })

  it('a stopped writing run says how far it got and writes only the missing posts on resume', async () => {
    const posts = { calendarId: 'c1', version: 2, status: 'partial', writtenPosts: 7, totalPosts: 12, canResume: true, failure: { code: 'AI_BAD_OUTPUT', message: 'The AI returned a calendar plan that did not meet Odito\'s checks. Please try again.' } }
    api.getSocialMonthPlan.mockResolvedValue({ success: true, data: state({ plan: plan({ status: 'approved' }), posts }) })
    api.resumeSocialContentCalendar.mockResolvedValue({ success: true, data: { started: true } })
    renderWithClient(<MonthPlanSection projectId="p1" />)
    expect(await screen.findByTestId('mp-partial')).toHaveTextContent('7 of 12 posts are written')
    fireEvent.click(screen.getByTestId('mp-resume-posts'))
    await waitFor(() => expect(api.resumeSocialContentCalendar).toHaveBeenCalledWith('p1'))
  })

  it('a refused start shows the server message', async () => {
    api.getSocialMonthPlan.mockResolvedValue({ success: true, data: state({ plan: plan({ status: 'approved' }), posts: null }) })
    api.writeSocialMonthPlanPosts.mockRejectedValue(apiError('Another calendar is being written for this project.', { code: 'CALENDAR_BUSY' }))
    renderWithClient(<MonthPlanSection projectId="p1" />)
    fireEvent.click(await screen.findByTestId('mp-write-posts'))
    expect(await screen.findByTestId('mp-write-error')).toHaveTextContent('Another calendar is being written')
  })
})
