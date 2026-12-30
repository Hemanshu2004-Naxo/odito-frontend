import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// No network: the weekly API module is mocked; React Query is real.
const api = vi.hoisted(() => ({
  getCurrent: vi.fn(), listPlans: vi.fn(), generate: vi.fn(), getTask: vi.fn(),
  preview: vi.fn(), approve: vi.fn(), apply: vi.fn(), undo: vi.fn(), markDone: vi.fn(), unmark: vi.fn(),
  skip: vi.fn(), snooze: vi.fn(), agent: vi.fn(), getSettings: vi.fn(), putSettings: vi.fn(), getPlan: vi.fn(), unsubscribe: vi.fn(),
  getVideo: vi.fn(), createVideo: vi.fn(),
}))
vi.mock('@/services/weeklyTasksService', () => ({ default: api, weeklyTasksService: api }))
vi.mock('@/lib/apiService', () => ({ default: {} }))
vi.mock('@/contexts/ProjectContext', () => ({ useProject: () => ({ activeProject: { _id: 'p1', main_url: 'https://shop.example/' } }) }))
vi.mock('@/components/layout/page-header-context', () => ({ usePageHeader: vi.fn() }))
const nav = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: nav.push, replace: nav.push }), useSearchParams: () => nav.params }))

import WeeklyBoard from './WeeklyBoard'
import WeeklyTaskDetail from './WeeklyTaskDetail'
import WeeklyHistory from './WeeklyHistory'
import UnsubscribeWeekly from '@/components/weekly/UnsubscribeWeekly'
import { usePageHeader } from '@/components/layout/page-header-context'
import {
  boardColumns, progressOf, typeMeta, fieldRows, autoActions, titleLengthTone, lengthTone, weekRangeLabel, resultProblemText, weeklyErrorMessage,
  targetLabel, timezoneLabel, valueKey, laterActions, developerText, agentLink, diyTargetRows,
} from '@/lib/weekly/weeklyView'

const wrap = (ui) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}
const U1 = 'https://shop.example/blog/post-1'
const U2 = 'https://shop.example/blog/post-2'
const TITLE_TASK = {
  id: 't1', planId: 'w1', catalogId: 'AUTO-TITLE', type: 'auto', status: 'suggested', manualFallback: false,
  targets: [{ kind: 'page', url: U1 }, { kind: 'page', url: U2 }],
  suggestions: { [U1]: { value: 'Post 1: the complete guide for small shops', source: 'trimmed' }, [U2]: null },
  evidence: { values: { pages: [{ url: U1, issueCode: 'title_too_long', currentValue: 'Post 1: the complete guide for small shops - Shop Example', currentLength: 57 }, { url: U2, issueCode: 'title_too_short', currentValue: 'Post 2', currentLength: 6 }] }, sources: [{ source: 'site_audit', collection: 'seo_page_issues', at: '2026-11-28T08:00:00Z' }] },
  score: { impact: 4, effort: 1, total: 20 },
  explanation: { title: 'Fix the page titles of 2 pages (1 of 2)', why: 'These 2 pages have title problems.', steps: ['Check the suggested title.', 'Press Preview.'], source: 'template' },
  fix: { channel: 'agent_change', changes: [] }, verification: null, agent: null,
}
const GBP_TASK = {
  id: 't2', planId: 'w1', catalogId: 'DIY-GBP-POST', type: 'diy', status: 'suggested', manualFallback: false,
  targets: [{ kind: 'gbp_location', refId: 'L1' }], evidence: { values: { daysSinceLastPost: 29 }, sources: [] },
  score: { impact: 3, effort: 2, total: 12 },
  explanation: { title: 'Publish a Google Business Profile post this week', why: 'Your last post was 29 days ago.', steps: ['Open your profile.'], source: 'template' },
  fix: { channel: 'none', changes: [] }, verification: null, agent: null,
}
const DEV_TASK = {
  id: 't3', planId: 'w1', catalogId: 'DEV-BROKEN-LINKS', type: 'dev', status: 'suggested', manualFallback: false,
  targets: [{ kind: 'page', url: U1 }], evidence: { values: { pages: [{ url: U1, issueCode: 'broken_links', brokenLinks: [{ url: 'https://shop.example/gone', statusCode: 404 }] }] }, sources: [] },
  score: { impact: 4, effort: 2, total: 16 },
  explanation: { title: 'Fix broken links on 1 page', why: 'Broken links found.', steps: ['Send this list to your developer.'], source: 'template' },
  fix: { channel: 'none', changes: [] }, verification: null, agent: null,
}
const CTR_TASK = {
  id: 't4', planId: 'w1', catalogId: 'AUTO-CTR', type: 'auto', status: 'suggested', manualFallback: false,
  targets: [{ kind: 'page', url: U1 }], suggestions: null,
  evidence: { values: { pageUrl: U1, impressions: 900, ctr: 0.01, position: 3.1, expectedCtr: 0.1, currentTitle: 'Old title', currentMeta: 'Old meta' }, sources: [] },
  score: { impact: 4, effort: 1, total: 20 }, explanation: { title: 'Get more clicks on /blog/post-1', why: 'w', steps: [] },
  fix: { channel: 'agent_change', changes: [] }, verification: null, agent: null,
}
const PLAN = { id: 'w1', weekKey: '2026-W49', status: 'ready', notes: [{ code: 'GBP', text: 'Not checked: reviews.' }] }
const CURRENT = {
  success: true, weekKey: '2026-W49', timezone: 'Asia/Kolkata', periodStart: '2026-11-29T18:30:00.000Z', periodEnd: '2026-12-06T18:30:00.000Z', plan: PLAN,
  tasks: [TITLE_TASK, { ...GBP_TASK, status: 'verified', verification: { status: 'verified', outcome: { text: 'Posted on 2026-12-01' } } }, { ...DEV_TASK, id: 't9', status: 'skipped' }, { ...TITLE_TASK, id: 't8', carriedFrom: 'old1', explanation: { ...TITLE_TASK.explanation, title: 'Carried title task' } }],
  previous: null,
}

const SETTINGS = { includeDev: false, maxTasks: 7, skipCooldownWeeks: 4, timezone: null, dayOfWeek: 1, localTime: '07:00', emailEnabled: true, rankRescanMax: 50, schedulerOn: false }
beforeEach(() => { api.getSettings.mockResolvedValue({ settings: SETTINGS }); nav.params = new URLSearchParams() })
afterEach(() => { cleanup(); vi.clearAllMocks() })

describe('weeklyView (pure)', () => {
  it('columns: new / carried / done / hidden, and progress', () => {
    const cols = boardColumns(CURRENT.tasks, [{ id: 'old' }])
    expect(cols.thisWeek.map((t) => t.id)).toEqual(['t1'])
    expect(cols.carried.map((t) => t.id)).toEqual(['t8', 'old'])
    expect(cols.done.map((t) => t.id)).toEqual(['t2'])
    expect(cols.hidden.map((t) => t.id)).toEqual(['t9'])
    expect(progressOf(CURRENT.tasks).label).toBe('1 of 3 done')
  })
  it('an auto task without WordPress reads as do-it-yourself', () => {
    expect(typeMeta(TITLE_TASK).label).toBe('Auto')
    expect(typeMeta({ ...TITLE_TASK, manualFallback: true }).label).toBe('Do it yourself')
  })
  it('field rows: title rows, CTR has two optional fields, alt rows show the image and page', () => {
    const changes = [{ id: 'c1', tool: 'meta_title', url: U1, status: 'proposed', before: 'Live title now', after: 'Post 1: the complete guide for small shops', fingerprint: 'f1' }]
    const rows = fieldRows(TITLE_TASK, changes)
    expect(rows[0]).toMatchObject({ path: '/blog/post-1', live: 'Live title now', suggestionSource: 'trimmed', key: U1 })
    expect(rows[1]).toMatchObject({ suggested: '', live: null, crawled: 'Post 2' })
    const ctr = fieldRows(CTR_TASK, [])
    expect(ctr.map((r) => [r.field, r.key, r.optional, r.crawled])).toEqual([['title', `title:${U1}`, true, 'Old title'], ['meta_description', `meta_description:${U1}`, true, 'Old meta']])
    expect(valueKey('AUTO-CTR', 'title', { url: U1 })).toBe(`title:${U1}`)
    const alt = fieldRows({ catalogId: 'AUTO-ALT', targets: [{ kind: 'image', url: 'https://shop.example/wp-content/uploads/a.webp', pageUrl: U1, refId: '130' }], evidence: { values: { images: [{ src: 'https://shop.example/wp-content/uploads/a.webp', altState: 'missing' }] } } }, [])
    expect(alt[0]).toMatchObject({ field: 'image_alt', path: 'a.webp on /blog/post-1', crawled: '(none)' })
    expect(autoActions(TITLE_TASK, changes)).toMatchObject({ canPreview: true, canApply: true, canUndo: false })
    expect(autoActions({ ...TITLE_TASK, status: 'applied' }, [{ ...changes[0], status: 'verified' }]).canUndo).toBe(true)
    expect(titleLengthTone('short')).toBe('poor')
    expect(lengthTone('x'.repeat(80), 'meta_description')).toBe('good')
  })
  it('labels: IST for Asia/Kolkata, week range, targets, skip/snooze rules, developer text, agent link', () => {
    expect(timezoneLabel('Asia/Kolkata')).toBe('IST')
    expect(weekRangeLabel(CURRENT.periodStart, CURRENT.periodEnd, 'Asia/Kolkata')).toBe('30 Nov – 6 Dec')
    expect(targetLabel(GBP_TASK)).toBe('Google Business Profile')
    expect(laterActions({ status: 'suggested' })).toEqual({ canSkip: true, canSnooze: true })
    expect(laterActions({ status: 'applied' })).toEqual({ canSkip: false, canSnooze: false })
    expect(developerText(DEV_TASK)).toMatch(/Page: https:\/\/shop.example\/blog\/post-1\n {2}- https:\/\/shop.example\/gone \(HTTP 404\)/)
    expect(agentLink({ agent: { runId: 'r1' } })).toBe('/app/agent?run=r1')
    expect(resultProblemText({ ok: false, code: 'INVALID_VALUE', field: 'meta_description', problems: ['TOO_SHORT'] })).toMatch(/70–160/)
    expect(resultProblemText({ ok: false, code: 'IMAGE_IDENTITY_MISMATCH' })).toMatch(/media library/)
    expect(weeklyErrorMessage({ code: 'SITE_DAILY_LIMIT', message: 'This site already had 5 tasks applied' })).toBe('This site already had 5 tasks applied')
  })
})

describe('WeeklyBoard', () => {
  it('shows Generate now when there is no plan and calls the API once', async () => {
    api.getCurrent.mockResolvedValueOnce({ ...CURRENT, plan: null, tasks: [] }).mockResolvedValue(CURRENT)
    api.generate.mockResolvedValue({ success: true, created: true })
    wrap(<WeeklyBoard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Generate now' }))
    await waitFor(() => expect(api.generate).toHaveBeenCalledWith('p1'))
    expect(await screen.findByText('1 of 3 done')).toBeTruthy()
  })
  it('an empty week explains why and can be checked again', async () => {
    const notes = [{ code: 'NO_TASKS', text: 'Your last site audit (2026-12-18) found nothing a weekly task can work on.' }, { code: 'NO_TASKS_SOURCES', text: 'More task types become possible with: Search Console.' }]
    api.getCurrent.mockResolvedValueOnce({ ...CURRENT, plan: { ...PLAN, notes }, tasks: [] }).mockResolvedValue(CURRENT)
    api.generate.mockResolvedValue({ success: true, created: true })
    wrap(<WeeklyBoard />)
    const panel = await screen.findByTestId('weekly-no-tasks')
    expect(within(panel).getByText('No tasks this week')).toBeTruthy()
    expect(within(panel).getByText(/found nothing a weekly task can work on/)).toBeTruthy()
    expect(within(panel).getByText(/Search Console/)).toBeTruthy()
    expect(screen.queryByTestId('weekly-progress')).toBeNull()
    fireEvent.click(within(panel).getByRole('button', { name: 'Check again' }))
    await waitFor(() => expect(api.generate).toHaveBeenCalledWith('p1'))
    expect(await screen.findByText('1 of 3 done')).toBeTruthy()
  })
  it('renders columns, the (1 of 2) label, carried tasks, skipped section and the IST week header', async () => {
    api.getCurrent.mockResolvedValue(CURRENT)
    wrap(<WeeklyBoard />)
    const thisWeek = await screen.findByTestId('col-this-week')
    expect(within(thisWeek).getByText('Fix the page titles of 2 pages (1 of 2)')).toBeTruthy()
    // Tabs with counts; one list at a time.
    expect(screen.getByTestId('weekly-tab-thisWeek').getAttribute('aria-selected')).toBe('true')
    expect(screen.getByTestId('weekly-tab-thisWeek').textContent).toBe('This week1')
    expect(screen.getByTestId('weekly-tab-carried').textContent).toBe('Carried over1')
    expect(screen.getByTestId('weekly-tab-done').textContent).toBe('Done1')
    expect(screen.queryByTestId('col-carried')).toBeNull()
    fireEvent.click(screen.getByTestId('weekly-tab-carried'))
    expect(within(screen.getByTestId('col-carried')).getByText('Carried title task')).toBeTruthy()
    expect(screen.queryByTestId('col-this-week')).toBeNull()
    fireEvent.keyDown(screen.getByRole('tablist', { name: 'Weekly tasks' }), { key: 'ArrowRight' })
    expect(screen.getByTestId('weekly-tab-done').getAttribute('aria-selected')).toBe('true')
    expect(within(screen.getByTestId('col-done')).getByText('Posted on 2026-12-01')).toBeTruthy()
    expect(within(screen.getByTestId('weekly-hidden')).getByText(/Skipped and snoozed \(1\)/)).toBeTruthy()
    const header = usePageHeader.mock.calls.at(-1)[0]
    render(header.meta)
    expect(screen.getByTestId('weekly-range').textContent).toBe('30 Nov – 6 Dec · IST')
  })
  it('Tasks / Video tabs: tasks show by default, Video shows only the video', async () => {
    api.getCurrent.mockResolvedValue(CURRENT)
    api.getVideo.mockResolvedValue({ video: { status: null, stale: false } })
    wrap(<WeeklyBoard />)
    expect(await screen.findByTestId('col-this-week')).toBeTruthy()
    expect(screen.getByTestId('weekly-view-tasks').getAttribute('aria-selected')).toBe('true')
    expect(screen.getByTestId('weekly-view-tasks').textContent).toBe('Tasks4')
    expect(screen.queryByTestId('weekly-video')).toBeNull()
    fireEvent.click(screen.getByTestId('weekly-view-video'))
    expect(screen.getByTestId('weekly-view-video').getAttribute('aria-selected')).toBe('true')
    expect(await screen.findByTestId('weekly-video')).toBeTruthy()
    expect(screen.queryByTestId('col-this-week')).toBeNull()
    expect(screen.queryByTestId('weekly-hidden')).toBeNull()
    fireEvent.keyDown(screen.getByRole('tablist', { name: 'This week views' }), { key: 'ArrowRight' })
    expect(screen.getByTestId('weekly-view-tasks').getAttribute('aria-selected')).toBe('true')
    expect(screen.getByTestId('col-this-week')).toBeTruthy()
  })
  it('a task opens like a dropdown inside its card (one at a time) and closes again', async () => {
    api.getCurrent.mockResolvedValue(CURRENT)
    api.getTask.mockImplementation((_p, id) => Promise.resolve({ task: id === 't1' ? TITLE_TASK : GBP_TASK, changes: [], events: [] }))
    wrap(<WeeklyBoard />)
    const thisWeek = await screen.findByTestId('col-this-week')
    const card = within(thisWeek).getAllByTestId('weekly-task-card')[0]
    expect(card.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(card)
    expect(card.getAttribute('aria-expanded')).toBe('true')
    const li = card.closest('li')
    expect(await within(li).findByText('Check the suggested title.')).toBeTruthy()
    expect(within(li).getByTestId('weekly-task-detail')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull() // no side drawer
    // Opening another card closes the first.
    // Clicking the card again closes it.
    fireEvent.click(card)
    expect(card.getAttribute('aria-expanded')).toBe('false')
    expect(within(li).queryByTestId('weekly-task-detail')).toBeNull()
    // Opening a card in another tab: only one card is ever open.
    fireEvent.click(card)
    fireEvent.click(screen.getByTestId('weekly-tab-done'))
    const done = within(screen.getByTestId('col-done')).getAllByTestId('weekly-task-card')[0]
    fireEvent.click(done)
    expect(done.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByTestId('weekly-tab-thisWeek'))
    expect(within(screen.getByTestId('col-this-week')).getAllByTestId('weekly-task-card')[0].getAttribute('aria-expanded')).toBe('false')
  })
  it('settings panel: saves only what changed (day, time, email, dev tasks, keyword checks) and says when automatic plans are off', async () => {
    api.getCurrent.mockResolvedValue(CURRENT)
    api.putSettings.mockResolvedValue({ settings: { ...SETTINGS, includeDev: true, dayOfWeek: 3, localTime: '09:30', emailEnabled: false, rankRescanMax: 10 } })
    wrap(<WeeklyBoard />)
    const panel = await screen.findByTestId('weekly-settings')
    expect(within(panel).getByText(/Automatic weekly plans are switched off/)).toBeTruthy()
    expect(within(panel).getByRole('button', { name: 'Save settings' }).disabled).toBe(true)
    fireEvent.change(within(panel).getByLabelText('New plan every'), { target: { value: '3' } })
    fireEvent.change(within(panel).getByLabelText('at'), { target: { value: '09:30' } })
    fireEvent.click(within(panel).getByLabelText(/Email me when a new plan is ready/))
    fireEvent.click(within(panel).getByLabelText(/Include developer tasks/))
    fireEvent.change(within(panel).getByLabelText('Re-check up to'), { target: { value: '10' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Save settings' }))
    await waitFor(() => expect(api.putSettings).toHaveBeenCalledWith('p1', { dayOfWeek: 3, localTime: '09:30', emailEnabled: false, includeDev: true, rankRescanMax: 10 }))
  })
})

describe('WeeklyTaskDetail (inside the expanded card)', () => {
  beforeEach(() => { api.getTask.mockReset() })
  it('auto: preview sends only edited values; approve sends the fingerprints shown; then apply', async () => {
    const proposed = [
      { id: 'c1', tool: 'meta_title', url: U1, status: 'proposed', before: 'Live title 1', after: 'Post 1: the complete guide for small shops', fingerprint: 'f1' },
      { id: 'c2', tool: 'meta_title', url: U2, status: 'proposed', before: 'Post 2', after: 'Post 2 guide: everything a small shop needs', fingerprint: 'f2' },
    ]
    api.getTask.mockResolvedValue({ task: TITLE_TASK, changes: [], events: [] })
    api.preview.mockResolvedValue({ task: TITLE_TASK, changes: proposed, events: [], results: [] })
    api.approve.mockResolvedValue({ task: { ...TITLE_TASK, status: 'approved' }, changes: proposed.map((c) => ({ ...c, status: 'approved' })), events: [] })
    api.apply.mockResolvedValue({ task: { ...TITLE_TASK, status: 'applied' }, changes: proposed.map((c) => ({ ...c, status: 'verified' })), events: [], results: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t1" />)
    const inputs = await screen.findAllByLabelText('New title')
    expect(inputs[0].value).toBe('Post 1: the complete guide for small shops')
    fireEvent.change(inputs[1], { target: { value: 'Post 2 guide: everything a small shop needs' } })
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    await waitFor(() => expect(api.preview).toHaveBeenCalledWith('p1', 't1', { [U2]: 'Post 2 guide: everything a small shop needs' }))
    fireEvent.click(await screen.findByRole('button', { name: /Approve & apply \(2\)/ }))
    await waitFor(() => expect(api.apply).toHaveBeenCalled())
    expect(api.approve).toHaveBeenCalledWith('p1', 't1', [{ changeId: 'c1', fingerprint: 'f1' }, { changeId: 'c2', fingerprint: 'f2' }])
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeTruthy()
  })
  it('CTR: two optional inputs; only the edited title is sent', async () => {
    api.getTask.mockResolvedValue({ task: CTR_TASK, changes: [], events: [] })
    api.preview.mockResolvedValue({ task: CTR_TASK, changes: [], events: [], results: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t4" />)
    fireEvent.change(await screen.findByLabelText(/New title \(leave empty to keep it\)/), { target: { value: 'A clearer title that people want to click' } })
    expect(screen.getByLabelText(/New meta description \(leave empty to keep it\)/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    await waitFor(() => expect(api.preview).toHaveBeenCalledWith('p1', 't4', { [`title:${U1}`]: 'A clearer title that people want to click' }))
  })
  it('auto without WordPress: shows the exact values, no apply button', async () => {
    api.getTask.mockResolvedValue({ task: { ...TITLE_TASK, manualFallback: true }, changes: [], events: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t1" />)
    expect(await screen.findByText(/Connect WordPress to let Odito apply this/)).toBeTruthy()
    expect(screen.getByText(/Post 1: the complete guide for small shops/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Preview' })).toBeNull()
  })
  it('auto on a Wix site without Wix connected: asks to connect Wix, never WordPress', async () => {
    api.getTask.mockResolvedValue({ task: { ...TITLE_TASK, manualFallback: true, fix: { ...TITLE_TASK.fix, platform: 'wix' } }, changes: [], events: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t1" />)
    expect(await screen.findByText(/Connect Wix to let Odito apply this.*Wix editor/)).toBeTruthy()
    expect(screen.queryByText(/WordPress/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Preview' })).toBeNull()
  })
  it('alt text on Wix: says Odito cannot change it on Wix, with no connect hint', async () => {
    const alt = { ...TITLE_TASK, catalogId: 'AUTO-ALT', manualFallback: true, fix: { ...TITLE_TASK.fix, platform: 'wix' } }
    expect(typeMeta(alt).hint).toBe('Add it in the Wix editor')
    expect(typeMeta({ ...alt, catalogId: 'AUTO-META' }).hint).toBe('Connect Wix to let Odito apply it')
  })
  it('diy: steps + Mark done', async () => {
    api.getTask.mockResolvedValue({ task: GBP_TASK, changes: [], events: [] })
    api.markDone.mockResolvedValue({ task: { ...GBP_TASK, status: 'in_progress' }, changes: [], events: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t2" />)
    expect(await screen.findByText('Open your profile.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Mark done' }))
    await waitFor(() => expect(api.markDone).toHaveBeenCalledWith('p1', 't2'))
    expect(await screen.findByRole('button', { name: 'Not done yet' })).toBeTruthy()
  })
  it('DIY alt text: lists each image with its page and suggestion, and can be copied for a developer', async () => {
    const IMG = 'https://shop.example/img/team.png'
    const ALT_DIY = {
      ...GBP_TASK, id: 't5', catalogId: 'DIY-ALT-TEXT', targets: [{ kind: 'image', url: IMG, pageUrl: U1 }],
      suggestions: { [IMG]: { value: 'Our team at the shop', source: 'caption' } },
      evidence: { values: { images: [{ src: IMG, pageUrl: U1, altState: 'missing' }], imageCount: 1 }, sources: [] },
      explanation: { title: 'Add alt text to 1 image', why: 'w', steps: ['Open the page.'], source: 'template' },
    }
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    api.getTask.mockResolvedValue({ task: ALT_DIY, changes: [], events: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t5" />)
    const list = await screen.findByTestId('weekly-diy-targets')
    expect(within(list).getByText('team.png').getAttribute('href')).toBe(IMG)
    expect(within(list).getByText('On /blog/post-1')).toBeTruthy()
    expect(within(list).getByText('Suggested alt text: Our team at the shop')).toBeTruthy()
    expect(screen.getByText('Images to fix (1)')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Copy for developer' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0][0]).toMatch(/Image: https:\/\/shop\.example\/img\/team\.png\n {2}- On \/blog\/post-1/)
  })
  it('DIY headings / schema: each page with its findings in plain words; non-web links are not clickable', () => {
    const task = (catalogId, pages) => ({ catalogId, evidence: { values: { pages } } })
    const rows = diyTargetRows(task('DIY-HEADINGS', [{ url: U1, issueCodes: ['multiple_h1_tags', 'heading_hierarchy_skipped'], details: { multiple_h1_tags: { h1Count: 3 }, heading_hierarchy_skipped: { skipped: ['from H2 → H4 (H3 missing)'] } } }]))
    expect(rows[0].title).toBe('/blog/post-1')
    expect(rows[0].lines).toEqual(['3 main headings (H1), keep one', 'Heading levels skip: from H2 → H4 (H3 missing)'])
    const schema = diyTargetRows(task('DIY-SCHEMA', [{ url: U2, issueCode: 'organization_schema', details: { organization_schema: { missingFields: ['address', 'telephone'] } } }]))
    expect(schema[0].lines).toEqual(['Business markup is missing: address, telephone'])
    expect(diyTargetRows(TITLE_TASK)).toEqual([])
    expect(developerText({ catalogId: 'DIY-SCHEMA', explanation: { title: 'T' }, evidence: { values: { pages: [{ url: U2, issueCode: 'schema_markup' }] } } })).toMatch(/Page: .*post-2\n {2}- No structured data on the page/)
  })
  it('dev: Copy for developer puts the list on the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    api.getTask.mockResolvedValue({ task: DEV_TASK, changes: [], events: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t3" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Copy for developer' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0][0]).toMatch(/HTTP 404/)
  })
  it('skip with a reason and note; snooze for 2 weeks', async () => {
    api.getTask.mockResolvedValue({ task: GBP_TASK, changes: [], events: [] })
    api.skip.mockResolvedValue({ task: { ...GBP_TASK, status: 'skipped' }, changes: [], events: [] })
    api.snooze.mockResolvedValue({ task: { ...GBP_TASK, status: 'snoozed', snoozedUntil: '2026-12-14T10:00:00Z' }, changes: [], events: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t2" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Snooze' }))
    fireEvent.change(screen.getByLabelText('Remind me in'), { target: { value: '2' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Snooze' }).at(-1))
    await waitFor(() => expect(api.snooze).toHaveBeenCalledWith('p1', 't2', 2))
    expect(await screen.findByText(/Snoozed/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull() // a snoozed task offers no skip/snooze
    cleanup()
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t2" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Skip' }))
    fireEvent.change(screen.getByLabelText(/Why skip it/), { target: { value: 'already_done' } })
    fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: 'Posted on Instagram' } })
    fireEvent.click(screen.getByRole('button', { name: 'Skip this task' }))
    await waitFor(() => expect(api.skip).toHaveBeenCalledWith('p1', 't2', 'already_done', 'Posted on Instagram'))
  })
  it('Do with AI Agent opens the conversation; a linked task shows the link', async () => {
    api.getTask.mockResolvedValue({ task: TITLE_TASK, changes: [], events: [] })
    api.agent.mockResolvedValue({ success: true, runId: 'run9', conversationId: 'run9', task: { ...TITLE_TASK, agent: { runId: 'run9' } } })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t1" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Do with AI Agent' }))
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/app/agent?run=run9'))
    cleanup()
    api.getTask.mockResolvedValue({ task: { ...TITLE_TASK, agent: { runId: 'run9', conversationId: 'run9' } }, changes: [], events: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t1" />)
    expect(await screen.findByText(/Being handled in AI Agent/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'open conversation' }).getAttribute('href')).toBe('/app/agent?run=run9')
  })
  it('shows a server error in plain words', async () => {
    api.getTask.mockResolvedValue({ task: { ...TITLE_TASK, lastError: { code: 'WP_UNREACHABLE', message: 'x' } }, changes: [], events: [] })
    wrap(<WeeklyTaskDetail projectId="p1" taskId="t1" />)
    expect(await screen.findByText(/WordPress could not be reached/)).toBeTruthy()
  })
})

describe('WeeklyHistory', () => {
  it('lists past weeks and shows one week read-only', async () => {
    api.listPlans.mockResolvedValue({ items: [{ id: 'w1', status: 'ready', periodStart: CURRENT.periodStart, periodEnd: CURRENT.periodEnd, timezone: 'Asia/Kolkata', counts: { total: 4 } }] })
    api.getPlan.mockResolvedValue({ plan: { id: 'w1', periodStart: CURRENT.periodStart, periodEnd: CURRENT.periodEnd, timezone: 'Asia/Kolkata', notes: [], cost: { dataforseoUsd: 0.0012 } }, tasks: [{ ...GBP_TASK, status: 'verified', verification: { status: 'verified', outcome: { text: 'Posted on 2026-12-01' } } }, { ...DEV_TASK, status: 'skipped', skip: { reason: 'not_relevant' } }] })
    nav.params = new URLSearchParams('plan=w1')
    wrap(<WeeklyHistory />)
    expect(await within(await screen.findByTestId('weeks-list')).findByText('4 tasks')).toBeTruthy()
    const detail = await screen.findByTestId('week-detail')
    expect(within(detail).getByText('1 of 1 done')).toBeTruthy()
    expect(within(detail).getByText('Posted on 2026-12-01')).toBeTruthy()
    expect(within(detail).getByText(/skipped: not relevant/)).toBeTruthy()
    expect(within(detail).getByText(/cost \$0\.0012/)).toBeTruthy()
    expect(api.getPlan).toHaveBeenCalledWith('p1', 'w1')
  })
})

describe('Unsubscribe page', () => {
  it('sends the token once and confirms', async () => {
    api.unsubscribe.mockResolvedValue({ success: true })
    nav.params = new URLSearchParams('token=abc.def')
    wrap(<UnsubscribeWeekly />)
    expect(await screen.findByText(/You will no longer get the weekly tasks email/)).toBeTruthy()
    expect(api.unsubscribe).toHaveBeenCalledTimes(1)
    expect(api.unsubscribe).toHaveBeenCalledWith('abc.def')
  })
  it('a bad or missing token explains the in-app way', async () => {
    api.unsubscribe.mockRejectedValue(Object.assign(new Error('bad'), { code: 'INVALID_TOKEN' }))
    nav.params = new URLSearchParams('token=bad')
    wrap(<UnsubscribeWeekly />)
    expect(await screen.findByText(/This link did not work/)).toBeTruthy()
  })
})
