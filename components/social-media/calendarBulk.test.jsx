import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { screen, within, fireEvent, waitFor } from '@testing-library/react'
import { renderWithClient, statusResponse } from '@/test-utils/socialMediaAI'
import { calendarItem, calendarResponse, calendarOptionsResponse } from '@/test-utils/socialMediaPlan'

vi.mock('next/link', async () => (await import('@/test-utils/socialMediaAI')).nextLinkMock())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/app/social-media/content-calendar', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }) => React.createElement(React.Fragment, null, children),
  DropdownMenuTrigger: ({ children }) => children,
  DropdownMenuContent: ({ children }) => React.createElement('div', null, children),
  DropdownMenuItem: ({ children, onSelect, disabled, asChild, className, ...props }) => (asChild ? children : React.createElement('button', { type: 'button', onClick: onSelect, disabled, ...props }, children)),
  DropdownMenuSeparator: () => React.createElement('hr'),
}))

const api = vi.hoisted(() => ({
  getSocialContentCalendar: vi.fn(), getSocialContentCalendarStatus: vi.fn(), getSocialAIContentStatus: vi.fn(), getSocialCalendarOptions: vi.fn(),
  getSocialPublications: vi.fn(), getSocialAIStrategy: vi.fn(), getSocialAccountsStatus: vi.fn(),
  previewBulkApproveSocialCalendar: vi.fn(), bulkApproveSocialCalendar: vi.fn(), previewBulkDesignSocialCalendar: vi.fn(), startBulkDesignSocialCalendar: vi.fn(),
}))
vi.mock('@/lib/apiService', () => ({ default: api }))

import { ContentPlanSection } from './ContentPlanSection'

/**
 * Bulk "Approve" and "Generate designs" in the calendar, through the real ContentPlanSection (real hooks and cache). The server's
 * preview decides which posts are acted on and why the others are left out; the UI only shows it, asks once, and shows each result.
 */

const A = calendarItem({ id: 'a', date: '2026-10-09', topic: 'Eye appointment checklist', stage: 'draft', revision: 2 })
const B = calendarItem({ id: 'b', date: '2026-10-12', topic: 'Blue light myths', stage: 'draft', revision: 0 })
const C = calendarItem({ id: 'c', date: '2026-10-14', topic: 'Meet Dr Rao', stage: 'ready_for_design', revision: 3, approvalId: 'ap-c' })
const D = calendarItem({ id: 'd', date: '2026-10-16', topic: 'Kids and screens', stage: 'ready_for_design', revision: 3, approvalId: 'ap-d' })

let state
function load(items = [A, B, C, D]) {
  state = calendarResponse({ status: 'ready', items })
  api.getSocialContentCalendar.mockImplementation(async () => state)
  api.getSocialCalendarOptions.mockResolvedValue(calendarOptionsResponse())
}
const mount = async () => {
  renderWithClient(<ContentPlanSection projectId="proj-1" />)
  fireEvent.click(await screen.findByTestId('view-list'))
  return screen.findByTestId('bulk-bar')
}

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset())
  api.getSocialAIContentStatus.mockResolvedValue({ success: true, data: { status: 'none' } })
  api.getSocialPublications.mockResolvedValue({ success: true, data: { publications: [], total: 0 } })
  api.getSocialAIStrategy.mockResolvedValue({ success: true, data: { status: 'ready', strategy: null } })
  api.getSocialAccountsStatus.mockResolvedValue(statusResponse())
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-08T12:00:00') })
})
afterEach(() => { vi.useRealTimers() })

describe('Calendar bulk actions — approve', () => {
  it('with nothing selected it acts on the posts shown: "Approve all drafts (2)"', async () => {
    load()
    const bar = await mount()
    expect(within(bar).getByTestId('bulk-approve')).toHaveTextContent('Approve all drafts (2)')
    expect(within(bar).getByTestId('bulk-scope')).toHaveTextContent('Acts on the posts shown')
  })

  it('the filter is the scope: "Draft" shows only drafts, and the action asks the server about exactly those', async () => {
    load()
    await mount()
    fireEvent.change(screen.getByTestId('status-filter'), { target: { value: 'draft' } })
    api.previewBulkApproveSocialCalendar.mockResolvedValue({ success: true, data: { eligible: [], excluded: [] } })
    fireEvent.click(screen.getByTestId('bulk-approve'))
    await waitFor(() => expect(api.previewBulkApproveSocialCalendar).toHaveBeenCalledWith('proj-1', ['a', 'b']))
  })

  it('shows the affected posts and the count before confirming; confirming sends the revisions that were seen; one result per post', async () => {
    load()
    await mount()
    api.previewBulkApproveSocialCalendar.mockResolvedValue({ success: true, data: {
      eligible: [{ itemId: 'a', topic: A.topic, date: A.date, revision: 2 }, { itemId: 'b', topic: B.topic, date: B.date, revision: 0 }],
      excluded: [{ itemId: 'c', topic: C.topic, stage: 'ready_for_design', reason: 'Already approved.' }],
    } })
    api.bulkApproveSocialCalendar.mockResolvedValue({ success: true, data: { approved: 1, results: [
      { itemId: 'a', ok: true, stage: 'ready_for_design', topic: A.topic },
      { itemId: 'b', ok: false, code: 'ITEM_CONFLICT', message: 'This post was changed.' },
    ] } })
    fireEvent.click(screen.getByTestId('plan-check-a'))
    fireEvent.click(screen.getByTestId('plan-check-b'))
    fireEvent.click(screen.getByTestId('plan-check-c'))
    expect(screen.getByTestId('bulk-scope')).toHaveTextContent('3 posts selected')
    fireEvent.click(screen.getByTestId('bulk-approve'))
    await waitFor(() => expect(api.previewBulkApproveSocialCalendar).toHaveBeenCalledWith('proj-1', ['a', 'b', 'c']))
    const dialog = await screen.findByTestId('bulk-dialog')
    expect(await within(dialog).findByTestId('bulk-count')).toHaveTextContent('2 posts will be approved')
    expect(within(dialog).getByTestId('bulk-eligible')).toHaveTextContent('Eye appointment checklist')
    expect(within(dialog).getByTestId('bulk-excluded')).toHaveTextContent('Meet Dr Rao: Already approved.')
    expect(api.bulkApproveSocialCalendar).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByTestId('bulk-confirm'))
    await waitFor(() => expect(api.bulkApproveSocialCalendar).toHaveBeenCalledWith('proj-1', [{ itemId: 'a', expectedRevision: 2 }, { itemId: 'b', expectedRevision: 0 }]))
    expect(await within(dialog).findByTestId('bulk-result-a')).toHaveTextContent('approved')
    expect(within(dialog).getByTestId('bulk-result-b')).toHaveTextContent('changed in another tab since you opened this')
    await waitFor(() => expect(api.getSocialContentCalendar.mock.calls.length).toBeGreaterThan(1)) // refreshed, no reload
    expect(screen.getByTestId('bulk-scope')).toHaveTextContent('Acts on the posts shown') // the selection was cleared
  })

  it('nothing to approve: the dialog says so and offers no confirm button', async () => {
    load()
    await mount()
    api.previewBulkApproveSocialCalendar.mockResolvedValue({ success: true, data: { eligible: [], excluded: [{ itemId: 'a', topic: A.topic, reason: 'Already scheduled.' }] } })
    fireEvent.click(screen.getByTestId('bulk-approve'))
    expect(await screen.findByTestId('bulk-none')).toBeInTheDocument()
    expect(screen.queryByTestId('bulk-confirm')).not.toBeInTheDocument()
  })
})

describe('Calendar bulk actions — designs', () => {
  it('3 selected, 2 qualify: "Generate designs for 2 posts", the third is explained, credits are stated honestly', async () => {
    load()
    await mount()
    api.previewBulkDesignSocialCalendar.mockResolvedValue({ success: true, data: {
      eligible: [{ itemId: 'c', topic: C.topic, date: C.date, publicationId: 'p-c', platform: 'instagram' }, { itemId: 'd', topic: D.topic, date: D.date, publicationId: 'p-d', platform: 'instagram' }],
      excluded: [{ itemId: 'a', topic: A.topic, stage: 'draft', reason: 'Not approved yet. Approve the post first.' }],
      posts: 2, concurrency: 2, credits: { known: false, message: 'Designs do not use credits on your plan today.' },
    } })
    api.startBulkDesignSocialCalendar.mockResolvedValue({ success: true, data: { queued: [{ itemId: 'c' }, { itemId: 'd' }], skipped: [], excluded: [] } })
    for (const id of ['a', 'c', 'd']) fireEvent.click(screen.getByTestId(`plan-check-${id}`))
    fireEvent.click(screen.getByTestId('bulk-design'))
    const dialog = await screen.findByTestId('bulk-dialog')
    expect(await within(dialog).findByTestId('bulk-confirm')).toHaveTextContent('Generate designs for 2 posts')
    expect(within(dialog).getByTestId('bulk-excluded')).toHaveTextContent('Eye appointment checklist: Not approved yet. Approve the post first.')
    expect(within(dialog).getByTestId('bulk-credits')).toHaveTextContent('Designs do not use credits on your plan today.')
    fireEvent.click(within(dialog).getByTestId('bulk-confirm'))
    await waitFor(() => expect(api.startBulkDesignSocialCalendar).toHaveBeenCalledWith('proj-1', ['c', 'd']))
    expect(await within(dialog).findByTestId('bulk-results')).toHaveTextContent('2 designs started')
  })

  it('"Generate designs" is disabled when no post in scope is ready for a design (approval comes first)', async () => {
    load([A, B])
    const bar = await mount()
    expect(within(bar).getByTestId('bulk-design')).toBeDisabled()
    expect(within(bar).getByTestId('bulk-approve')).toBeEnabled()
  })

  it('a preview failure is shown in the dialog and nothing is started', async () => {
    load()
    await mount()
    api.previewBulkDesignSocialCalendar.mockRejectedValue(Object.assign(new Error('The server had a problem.'), { status: 500 }))
    fireEvent.click(screen.getByTestId('bulk-design'))
    expect(await screen.findByTestId('bulk-error')).toHaveTextContent('The server had a problem.')
    expect(api.startBulkDesignSocialCalendar).not.toHaveBeenCalled()
  })
})
