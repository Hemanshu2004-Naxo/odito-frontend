import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { screen, within, fireEvent, waitFor } from '@testing-library/react'
import { renderWithClient, statusResponse, ACTIVE_INSTAGRAM } from '@/test-utils/socialMediaAI'
import { calendarItem, calendarResponse, calendarOptionsResponse } from '@/test-utils/socialMediaPlan'

vi.mock('next/link', async () => (await import('@/test-utils/socialMediaAI')).nextLinkMock())
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/app/social-media/content-calendar', useSearchParams: () => new URLSearchParams() }))
// Radix's DropdownMenu opens through Pointer Events, which jsdom lacks: the shell is mocked and its items are always rendered (see contentPlan.test.jsx)
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }) => React.createElement(React.Fragment, null, children),
  DropdownMenuTrigger: ({ children }) => children,
  DropdownMenuContent: ({ children }) => React.createElement('div', { 'data-testid': 'dropdown-content' }, children),
  DropdownMenuItem: ({ children, onSelect, disabled, asChild, className, ...props }) => (asChild ? children : React.createElement('button', { type: 'button', onClick: onSelect, disabled, ...props }, children)),
  DropdownMenuSeparator: () => React.createElement('hr'),
}))

const api = vi.hoisted(() => ({
  getSocialContentCalendar: vi.fn(), getSocialContentCalendarStatus: vi.fn(), generateSocialContentCalendar: vi.fn(), getSocialAIContentStatus: vi.fn(),
  getSocialCalendarOptions: vi.fn(), updateSocialCalendarItem: vi.fn(), createSocialCalendarItem: vi.fn(), approveSocialCalendarItem: vi.fn(),
  revokeSocialCalendarItemApproval: vi.fn(), regenerateSocialCalendarItem: vi.fn(), generateSocialCalendarItemContent: vi.fn(),
  getSocialPublications: vi.fn(), getSocialAIStrategy: vi.fn(), getSocialCalendarItemApproval: vi.fn(), removeSocialCalendarItem: vi.fn(),
  restoreSocialCalendarItem: vi.fn(), generateSocialAIDesign: vi.fn(), getSocialAIDesignStatus: vi.fn(), approveSocialDesign: vi.fn(),
  getSocialAccountsStatus: vi.fn(), scheduleSocialPublication: vi.fn(), regenerateSocialV5Post: vi.fn(),
}))
vi.mock('@/lib/apiService', () => ({ default: api }))

import { ContentPlanSection } from './ContentPlanSection'

/**
 * The calendar post workspace, driven through the REAL ContentPlanSection (real hooks, real React Query cache) with only the network
 * replaced. One Instagram carousel goes through the journey: edit -> Save changes -> Approve post -> Generate design -> Approve design
 * -> Schedule post. Every fixture is shaped like the backend's response (toApiItem: `stage`, `slideTexts`, `approvalId`, publications).
 */

const SLIDES = ['Bring your current glasses', 'List the medicines you take', 'Have your insurance card ready']
const CAROUSEL = calendarItem({
  id: 'i1', date: '2026-10-07', platforms: ['instagram'], format: 'carousel', topic: 'Eye appointment checklist', onCreativeText: 'Before your eye exam',
  slideTexts: SLIDES, caption: 'Getting ready for your eye appointment? Here is what to bring.', hashtags: ['#eyecare'], primaryCta: 'Book your visit', stage: 'draft', status: 'planned',
})
const pub = (over = {}) => ({
  id: 'pub-1', platform: 'instagram', status: 'draft', approvalState: 'content_approved', approvalId: 'appr-1', content: 'Getting ready for your eye appointment? Here is what to bring.',
  contentVersion: 1, designVersion: 0, media: [], mediaCount: 0, socialAccountId: null, stage: 'ready_for_design', designOutOfDate: false, ...over,
})
const approvedItem = (stage, pubOver = {}, over = {}) => ({ ...CAROUSEL, revision: 1, stage, approvalId: 'appr-1', status: 'content_generated', publications: [pub({ stage, ...pubOver })], publicationIds: ['pub-1'], ...over })

let state
const setItems = (items) => { state = calendarResponse({ status: 'ready', items }) }
function load(items = [CAROUSEL], { options = {} } = {}) {
  setItems(items)
  api.getSocialContentCalendar.mockImplementation(async () => state)
  api.getSocialCalendarOptions.mockResolvedValue(calendarOptionsResponse({ platforms: [{ platform: 'facebook', connected: false, inStrategy: true }, { platform: 'instagram', connected: false, inStrategy: true }], ...options }))
}
/** Like the real server: what a write answers with is what the next calendar read returns too. */
const serve = (item) => { state = { ...state, data: { ...state.data, items: state.data.items.map((i) => (i.id === item.id ? item : i)) } }; return item }

const mount = () => renderWithClient(<ContentPlanSection projectId="proj-1" />)
const openItem = async (id = 'i1') => {
  const view = mount()
  fireEvent.click(await screen.findByTestId('view-list'))
  fireEvent.click(await screen.findByTestId(`plan-row-${id}`))
  await screen.findByTestId('item-footer')
  return view
}
const modal = () => screen.getByTestId('item-modal')
const primary = () => within(screen.getByTestId('item-footer')).getAllByRole('button').find((b) => b.dataset.testid?.startsWith('item-primary-'))
const type = (el, value) => fireEvent.change(el, { target: { value } })
const openSlides = () => fireEvent.click(screen.getByTestId('review-slides-toggle'))

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset())
  router.push.mockReset()
  api.getSocialAIContentStatus.mockResolvedValue({ success: true, data: { status: 'none', generation: null, publication: null } })
  api.getSocialPublications.mockResolvedValue({ success: true, data: { publications: [], total: 0 } })
  api.getSocialAIStrategy.mockResolvedValue({ success: true, data: { status: 'ready', strategy: null } })
  api.getSocialAccountsStatus.mockResolvedValue(statusResponse())
  api.getSocialAIDesignStatus.mockResolvedValue({ success: true, data: { status: 'none' } })
  api.getSocialCalendarItemApproval.mockResolvedValue({ success: true, data: { approval: { approvedByYou: true, approvedAt: '2026-10-08T10:00:00.000Z', revision: 1 } } })
  window.sessionStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-08T12:00:00') })
})
afterEach(() => { vi.useRealTimers() })

// ── layout ───────────────────────────────────────────────────────────────────

describe('Calendar post — layout', () => {
  it('opens a centered modal titled with the topic, its date and its stage; the table stays behind it', async () => {
    load()
    await openItem()
    expect(screen.getByRole('dialog')).toBe(modal())
    expect(modal().className).not.toMatch(/right-0|slide-in-from-right/)
    expect(screen.getByTestId('item-modal-title')).toHaveTextContent('Eye appointment checklist')
    expect(screen.getByTestId('item-date-label')).toHaveTextContent('Wed 7 Oct 2026')
    expect(screen.getByTestId('item-status')).toHaveTextContent('Draft')
    expect(screen.getByTestId('plan-table')).toBeInTheDocument()
  })

  it('separates "Social caption" from "Text on the image": the cover is shown directly, slides under Review slides, the rest under More options', async () => {
    load()
    await openItem()
    expect(screen.getByTestId('caption-input')).toHaveValue(CAROUSEL.caption)
    expect(screen.getByTestId('cover-text')).toHaveValue('Before your eye exam')
    expect(screen.getByTestId('section-caption')).toHaveTextContent('Social caption')
    expect(screen.getByTestId('section-image-text')).toHaveTextContent('Cover text (slide 1)')
    expect(screen.queryByTestId('slide-text-0')).not.toBeInTheDocument()
    expect(screen.getByTestId('review-slides-toggle')).toHaveTextContent('Review slides (5 slides: cover, 3 points, last slide)')
    openSlides()
    expect(SLIDES.map((_, i) => screen.getByTestId(`slide-text-${i}`).value)).toEqual(SLIDES)
    expect(screen.getByTestId('cta-slide')).toHaveValue('Book your visit')
    expect(screen.queryByLabelText('Topic')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('more-options-toggle'))
    expect(within(screen.getByTestId('more-options')).getByLabelText('Topic')).toHaveValue('Eye appointment checklist')
  })

  it('a single-image post has "Text on the image" and no slides', async () => {
    load([{ ...CAROUSEL, format: 'static_post', slideTexts: [] }])
    await openItem()
    expect(screen.getByTestId('cover-text')).toHaveValue('Before your eye exam')
    expect(screen.getByTestId('section-image-text')).not.toHaveTextContent('Cover text')
    expect(screen.queryByTestId('review-slides')).not.toBeInTheDocument()
  })

  it('a carousel without slides gets them from "Write the slides with AI" (asks only for the slides)', async () => {
    const empty = { ...CAROUSEL, slideTexts: [], slideTextsDefault: [], revision: 2 }
    load([empty])
    api.regenerateSocialCalendarItem.mockImplementation(async () => ({ success: true, data: { item: serve({ ...empty, revision: 3, slideTexts: SLIDES }), regenerated: ['slideTexts'], warnings: [] } }))
    await openItem()
    openSlides()
    fireEvent.click(screen.getByTestId('write-slides-ai'))
    const dialog = await screen.findByTestId('regenerate-dialog')
    expect(within(dialog).getByRole('checkbox', { name: /Carousel slides/ })).toBeChecked()
    expect(within(dialog).getAllByRole('checkbox').filter((c) => c.checked)).toHaveLength(1)
    fireEvent.click(within(dialog).getByTestId('regenerate-confirm'))
    await waitFor(() => expect(api.regenerateSocialCalendarItem).toHaveBeenCalledWith('proj-1', 'i1', { expectedRevision: 2, fields: ['slideTexts'], overwriteEdited: false }))
    await waitFor(() => expect(screen.getByTestId('slide-text-0')).toHaveValue(SLIDES[0]))
  })

  it('a calendar v5 post shows its post details and is rewritten as a whole post (one call, edited words named first)', async () => {
    const details = {
      monthPlanId: 'mp1', funnel: 'mofu', postTime: '18:00', timeBasis: 'starting_estimate', offerRef: null, headline: 'Before your eye exam', subline: '',
      kicker: 'For first visits', lastSlide: { cta: 'Book your visit', saveShareLine: 'Save it for the day' }, seoKeywords: ['eye exam', 'eye clinic', 'eye checklist'],
      engagement: { type: 'question', text: 'What do you always forget?' }, facebookNotes: '', scene: { object: 'a pair of glasses', action: 'a hand folds them', setting: 'on a clinic desk' },
      pictureStyle: 'photo', warnings: ['Slide 2 has 14 words; about 12 reads best.'], writtenAt: '2027-01-10T09:00:00.000Z',
    }
    const v5 = { ...CAROUSEL, revision: 4, editedFields: ['caption'], postDetails: details }
    load([v5])
    api.regenerateSocialV5Post.mockImplementation(async () => ({ success: true, data: { item: serve({ ...v5, revision: 5, editedFields: [], caption: 'A fresh caption.' }), warnings: [] } }))
    await openItem()
    expect(screen.getByTestId('v5-kicker')).toHaveTextContent('For first visits')
    expect(screen.getByTestId('v5-scene')).toHaveTextContent('a pair of glasses · a hand folds them · on a clinic desk · Photo')
    expect(screen.getByTestId('v5-seo')).toHaveTextContent('eye exam · eye clinic · eye checklist')
    expect(screen.getByTestId('v5-time')).toHaveTextContent('18:00')
    expect(screen.getByTestId('v5-warnings')).toHaveTextContent('about 12 reads best')
    fireEvent.click(screen.getByTestId('more-options-toggle'))
    fireEvent.click(screen.getByTestId('item-regenerate'))
    const dialog = await screen.findByTestId('v5-rewrite-dialog')
    expect(screen.queryByTestId('regenerate-dialog')).not.toBeInTheDocument()
    expect(within(dialog).getByTestId('v5-rewrite-overwrite')).toHaveTextContent('caption')
    fireEvent.click(within(dialog).getByTestId('v5-rewrite-confirm'))
    await waitFor(() => expect(api.regenerateSocialV5Post).toHaveBeenCalledWith('proj-1', 'i1', { expectedRevision: 4, overwriteEdited: true }))
    await waitFor(() => expect(screen.getByTestId('caption-input')).toHaveValue('A fresh caption.'))
    expect(api.regenerateSocialCalendarItem).not.toHaveBeenCalled()
  })

  it('an older (v4) post has no v5 details panel', async () => {
    load()
    await openItem()
    expect(screen.queryByTestId('v5-details')).not.toBeInTheDocument()
  })

  it('only a carousel offers its slides to the AI rewrite', async () => {
    load([{ ...CAROUSEL, format: 'static_post', slideTexts: [] }])
    await openItem()
    fireEvent.click(screen.getByTestId('more-options-toggle'))
    fireEvent.click(screen.getByTestId('item-regenerate'))
    const dialog = await screen.findByTestId('regenerate-dialog')
    expect(within(dialog).queryByRole('checkbox', { name: /Carousel slides/ })).not.toBeInTheDocument()
  })

  it('a loading state while the options load, and Try again when they fail', async () => {
    load()
    api.getSocialCalendarOptions.mockReset()
    api.getSocialCalendarOptions.mockRejectedValue(new Error('options boom'))
    mount()
    fireEvent.click(await screen.findByTestId('view-list'))
    fireEvent.click(await screen.findByTestId('plan-row-i1'))
    const error = await screen.findByTestId('item-options-error', {}, { timeout: 5000 })
    expect(error).toHaveTextContent('options boom')
    api.getSocialCalendarOptions.mockResolvedValue(calendarOptionsResponse())
    fireEvent.click(within(error).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByTestId('item-footer')).toBeInTheDocument()
  })

  it('with no account connected a draft can still be edited and approved (drafts come before connecting)', async () => {
    load()
    await openItem()
    expect(primary()).toHaveTextContent('Approve post')
    expect(primary()).toBeEnabled()
    expect(screen.getByTestId('design-not-yet')).toHaveTextContent('Approve the post first')
  })
})

// ── one primary action per stage ─────────────────────────────────────────────

describe('Calendar post — one primary action for the current stage', () => {
  const cases = [
    ['draft', CAROUSEL, 'Approve post'],
    ['ready_for_design', approvedItem('ready_for_design'), 'Generate design'],
    ['designing', approvedItem('designing', { designing: true }), 'Generating design…'],
    ['design_ready', approvedItem('design_ready', { media: [{ url: 'https://cdn.example.com/1.png' }], mediaCount: 1, designVersion: 1 }), 'Approve design'],
    ['design_out_of_date', approvedItem('design_out_of_date', { media: [{ url: 'https://cdn.example.com/1.png' }], mediaCount: 1, designOutOfDate: true }), 'Regenerate design'],
    ['ready_to_schedule', approvedItem('ready_to_schedule', { media: [{ url: 'https://cdn.example.com/1.png' }], mediaCount: 1, approvalState: 'design_approved' }), 'Schedule post'],
  ]
  for (const [stage, item, label] of cases) {
    it(`${stage}: "${label}"`, async () => {
      load([item])
      await openItem()
      const buttons = within(screen.getByTestId('item-footer')).getAllByRole('button').filter((b) => b.dataset.testid?.startsWith('item-primary-'))
      expect(buttons).toHaveLength(1)
      expect(buttons[0]).toHaveTextContent(label)
    })
  }

  it('any unsaved edit turns the primary action into "Save changes"', async () => {
    load()
    await openItem()
    type(screen.getByTestId('caption-input'), 'A new caption')
    expect(primary()).toHaveTextContent('Save changes')
    expect(screen.getByTestId('item-cancel')).toHaveTextContent('Cancel')
  })

  it('a scheduled post points to Publishing and warns that editing the wording cancels the schedule', async () => {
    load([approvedItem('scheduled', { status: 'scheduled', approvalState: 'design_approved', media: [{ url: 'x.png' }], mediaCount: 1 })])
    await openItem()
    expect(screen.getByTestId('item-stage-note')).toHaveTextContent('Editing the wording here cancels the schedule')
    expect(within(screen.getByTestId('item-stage-note')).getByRole('link', { name: 'Publishing' })).toHaveAttribute('href', '/app/social-media/scheduled-posts')
  })

  it('a project with a separate wording review: the post waits in Review, no design action', async () => {
    load([approvedItem('wording_review', { approvalState: 'content_review' })])
    await openItem()
    expect(screen.getByTestId('item-stage-note')).toHaveTextContent('waiting for its extra review')
    expect(primary()).toBeUndefined()
  })
})

// ── edit, save, approve ──────────────────────────────────────────────────────

describe('Calendar post — editing and approving (single carousel journey)', () => {
  it('caption, cover and one slide are saved in ONE request with the revision that was seen; the form keeps them after the save', async () => {
    load()
    await openItem()
    api.updateSocialCalendarItem.mockImplementation(async (pid, id, body) => {
      const { expectedRevision: _r, ...fields } = body
      return { success: true, data: { item: serve({ ...CAROUSEL, ...fields, revision: 1 }), changed: Object.keys(fields) } }
    })
    type(screen.getByTestId('caption-input'), 'Your eye appointment, made easy.')
    type(screen.getByTestId('cover-text'), 'Your eye appointment checklist')
    openSlides()
    type(screen.getByTestId('slide-text-1'), 'Write down the medicines you take')
    fireEvent.click(primary())
    await waitFor(() => expect(api.updateSocialCalendarItem).toHaveBeenCalledTimes(1))
    expect(api.updateSocialCalendarItem).toHaveBeenCalledWith('proj-1', 'i1', {
      expectedRevision: 0, caption: 'Your eye appointment, made easy.', onCreativeText: 'Your eye appointment checklist',
      slideTexts: [SLIDES[0], 'Write down the medicines you take', SLIDES[2]],
    })
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('Changes saved.')
    expect(screen.getByTestId('cover-text')).toHaveValue('Your eye appointment checklist')
    expect(screen.getByTestId('slide-text-1')).toHaveValue('Write down the medicines you take')
    expect(primary()).toHaveTextContent('Approve post')
  })

  it('the saved edits survive closing the post and opening it again (they come from the server, not the form)', async () => {
    load()
    await openItem()
    api.updateSocialCalendarItem.mockImplementation(async (pid, id, body) => {
      const { expectedRevision: _r, ...fields } = body
      return { success: true, data: { item: serve({ ...CAROUSEL, ...fields, revision: 1 }), changed: Object.keys(fields) } }
    })
    type(screen.getByTestId('cover-text'), 'Your eye appointment checklist')
    fireEvent.click(primary())
    await screen.findByText('Changes saved.')
    fireEvent.click(screen.getByTestId('item-cancel'))
    await waitFor(() => expect(screen.queryByTestId('item-modal')).not.toBeInTheDocument())
    fireEvent.click(screen.getByTestId('plan-row-i1'))
    expect(await screen.findByTestId('cover-text')).toHaveValue('Your eye appointment checklist')
  })

  it('client checks stop an empty slide before any request, and point to Review slides', async () => {
    load()
    await openItem()
    openSlides()
    type(screen.getByTestId('slide-text-0'), '')
    fireEvent.click(primary())
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('Fix the highlighted fields')
    expect(screen.getByText('Add the text for this slide, or remove the slide.')).toBeInTheDocument()
    expect(api.updateSocialCalendarItem).not.toHaveBeenCalled()
  })

  it('"Approve post" sends the revision that was seen and moves the post on to "Generate design"', async () => {
    load()
    await openItem()
    api.approveSocialCalendarItem.mockImplementation(async () => ({ success: true, data: { item: serve(approvedItem('ready_for_design')) } }))
    fireEvent.click(primary())
    await waitFor(() => expect(api.approveSocialCalendarItem).toHaveBeenCalledWith('proj-1', 'i1', 0, { keepDesign: false }))
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('Post approved. Next: generate the design.')
    await waitFor(() => expect(primary()).toHaveTextContent('Generate design'))
    expect(screen.getByTestId('item-status')).toHaveTextContent('Ready for design')
    expect(await screen.findByTestId('item-approval-record')).toHaveTextContent('Approved by you')
  })

  it('a second "Approve post" (double click / retry) is harmless: the server answers alreadyApproved and the UI says so', async () => {
    load()
    await openItem()
    api.approveSocialCalendarItem.mockImplementation(async () => ({ success: true, data: { alreadyApproved: true, item: serve(approvedItem('ready_for_design')) } }))
    fireEvent.click(primary())
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('This post was already approved.')
  })

  it('the button is disabled while the approval is in flight, so a double click sends one request', async () => {
    load()
    await openItem()
    let release
    api.approveSocialCalendarItem.mockReturnValue(new Promise((r) => { release = r }))
    const button = primary()
    fireEvent.click(button)
    fireEvent.click(button)
    await waitFor(() => expect(button).toBeDisabled())
    expect(api.approveSocialCalendarItem).toHaveBeenCalledTimes(1)
    release({ success: true, data: { item: serve(approvedItem('ready_for_design')) } })
    await screen.findByText(/Post approved/)
  })

  it('a project that needs a wording review: approving says the post now waits in Review', async () => {
    load()
    await openItem()
    api.approveSocialCalendarItem.mockImplementation(async () => ({ success: true, data: { separateWordingReview: true, item: serve(approvedItem('wording_review', { approvalState: 'content_review' })) } }))
    fireEvent.click(primary())
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('It now waits for the wording review in Review.')
  })

  it('another tab changed the post: the approval is refused, the post is named, and the editor follows the latest version', async () => {
    load()
    await openItem()
    const latest = { ...CAROUSEL, revision: 4, onCreativeText: 'Changed in the other tab' }
    api.approveSocialCalendarItem.mockImplementation(async () => { serve(latest); throw Object.assign(new Error('This post was changed somewhere else.'), { status: 409, details: { code: 'ITEM_CONFLICT', item: latest } }) })
    fireEvent.click(primary())
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('"Eye appointment checklist" was changed in another tab or by someone else')
    await waitFor(() => expect(screen.getByTestId('cover-text')).toHaveValue('Changed in the other tab'))
  })

  it('a save that meets another tab\'s edit keeps the customer\'s words and offers the latest version', async () => {
    load()
    await openItem()
    const latest = { ...CAROUSEL, revision: 3, caption: 'Edited in another tab' }
    api.updateSocialCalendarItem.mockRejectedValue(Object.assign(new Error('Changed elsewhere.'), { status: 409, details: { code: 'ITEM_CONFLICT', item: latest } }))
    type(screen.getByTestId('caption-input'), 'My local caption')
    fireEvent.click(primary())
    expect(await screen.findByTestId('item-changed-elsewhere')).toHaveTextContent('needs your review')
    expect(screen.getByTestId('caption-input')).toHaveValue('My local caption')
    fireEvent.click(screen.getByRole('button', { name: /Discard my edits and load the latest/ }))
    expect(screen.getByTestId('caption-input')).toHaveValue('Edited in another tab')
  })

  it('a failed save keeps every unsaved edit and shows the server\'s message', async () => {
    load()
    await openItem()
    api.updateSocialCalendarItem.mockRejectedValue(Object.assign(new Error('The server had a problem.'), { status: 500 }))
    type(screen.getByTestId('cover-text'), 'Precious cover')
    fireEvent.click(primary())
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('The server had a problem.')
    expect(screen.getByTestId('cover-text')).toHaveValue('Precious cover')
    expect(primary()).toHaveTextContent('Save changes')
  })

  it('closing with unsaved edits asks first; Keep editing keeps them', async () => {
    load()
    await openItem()
    type(screen.getByTestId('caption-input'), 'Unsaved')
    fireEvent.click(screen.getByTestId('item-cancel'))
    fireEvent.click(await screen.findByRole('button', { name: 'Keep editing' }))
    expect(screen.getByTestId('caption-input')).toHaveValue('Unsaved')
  })
})

// ── design ───────────────────────────────────────────────────────────────────

describe('Calendar post — design', () => {
  it('"Generate design" is an explicit click on the approved version (the linked post\'s contentVersion)', async () => {
    load([approvedItem('ready_for_design')])
    await openItem()
    api.generateSocialAIDesign.mockResolvedValue({ success: true, data: { status: 'generating' } })
    fireEvent.click(primary())
    await waitFor(() => expect(api.generateSocialAIDesign).toHaveBeenCalledWith('proj-1', { publicationId: 'pub-1', contentVersion: 1, replaceApproved: false }))
  })

  it('a ready design is shown beside its approved caption; "Approve design" approves that version', async () => {
    load([approvedItem('design_ready', { media: [1, 2, 3, 4, 5].map((n) => ({ url: `https://cdn.example.com/${n}.png` })), mediaCount: 5, designVersion: 2, approvalState: 'design_review' })])
    await openItem()
    const area = screen.getByTestId('design-area-instagram')
    expect(within(area).getAllByRole('img')).toHaveLength(5)
    expect(within(area).getByTestId('design-caption-instagram')).toHaveTextContent('Getting ready for your eye appointment?')
    expect(within(area).getByTestId('design-regenerate-instagram')).toBeInTheDocument()
    api.approveSocialDesign.mockResolvedValue({ success: true, data: {} })
    fireEvent.click(primary())
    await waitFor(() => expect(api.approveSocialDesign).toHaveBeenCalledWith('proj-1', 'pub-1', 2, false))
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('Design approved. Next: schedule the post.')
  })

  it('a quality flag asks before approving the design anyway', async () => {
    load([approvedItem('design_ready', { media: [{ url: 'a.png' }], mediaCount: 1, designVersion: 1 })])
    await openItem()
    api.approveSocialDesign.mockRejectedValueOnce(Object.assign(new Error('Needs attention'), { status: 409, details: { code: 'DESIGN_NEEDS_ATTENTION', attention: [{ slide: 'p2', message: 'Slide 3 text is cut off' }] } }))
    api.approveSocialDesign.mockResolvedValueOnce({ success: true, data: {} })
    fireEvent.click(primary())
    fireEvent.click(await screen.findByRole('button', { name: 'Approve anyway' }))
    await waitFor(() => expect(api.approveSocialDesign).toHaveBeenLastCalledWith('proj-1', 'pub-1', 1, true))
  })

  it('a design that could not fit a slide names it, and "Shorten this text" opens that slide', async () => {
    load([approvedItem('ready_for_design', { media: [] })])
    api.getSocialAIDesignStatus.mockResolvedValue({ success: true, data: { status: 'failed', generation: { failure: { message: 'Slide 3 is too long to fit.', slide: 'p2' } } } })
    await openItem()
    const failed = await screen.findByTestId('design-failed-instagram')
    expect(failed).toHaveTextContent('Slide 3 is too long to fit.')
    fireEvent.click(within(failed).getByTestId('design-shorten-instagram'))
    expect(await screen.findByTestId('slide-text-1')).toBeInTheDocument()
  })

  it('an out-of-date design stays visible with its label until the customer regenerates it', async () => {
    load([approvedItem('design_out_of_date', { media: [{ url: 'old.png' }], mediaCount: 1, designOutOfDate: true })])
    await openItem()
    expect(screen.getByTestId('design-out-of-date-instagram')).toHaveTextContent('Out of date')
    expect(within(screen.getByTestId('design-media-instagram')).getByRole('img')).toBeInTheDocument()
    expect(api.generateSocialAIDesign).not.toHaveBeenCalled()
    expect(primary()).toHaveTextContent('Regenerate design')
  })
})

// ── edits after approval ─────────────────────────────────────────────────────

describe('Calendar post — edits after approval', () => {
  it('changing the printed text of an approved post says it must be approved again and the design is out of date', async () => {
    const before = approvedItem('design_ready', { media: [{ url: 'a.png' }], mediaCount: 1 })
    load([before])
    await openItem()
    api.updateSocialCalendarItem.mockImplementation(async () => ({ success: true, data: { approvalRevoked: true, changed: ['onCreativeText'], item: serve({ ...before, revision: 2, stage: 'draft', approvalId: null, onCreativeText: 'New cover', publications: [pub({ stage: 'design_out_of_date', designOutOfDate: true, media: [{ url: 'a.png' }], mediaCount: 1 })] }) } }))
    type(screen.getByTestId('cover-text'), 'New cover')
    fireEvent.click(primary())
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('Saved. Approve the post again. The text on the image changed, so the design is marked out of date.')
    await waitFor(() => expect(primary()).toHaveTextContent('Approve post'))
  })

  it('after a caption-only edit, "Keep current design" is offered (on by default) and sent with the approval', async () => {
    const draftAgain = { ...CAROUSEL, revision: 2, stage: 'draft', printedKey: 'k1', publications: [pub({ stage: 'draft', media: [{ url: 'a.png' }], mediaCount: 1, designPrintedKey: 'k1' })] }
    load([draftAgain])
    await openItem()
    const keep = within(screen.getByTestId('keep-design')).getByRole('checkbox')
    expect(keep).toBeChecked()
    api.approveSocialCalendarItem.mockImplementation(async () => ({ success: true, data: { item: serve(approvedItem('ready_to_schedule')) } }))
    fireEvent.click(primary())
    await waitFor(() => expect(api.approveSocialCalendarItem).toHaveBeenCalledWith('proj-1', 'i1', 2, { keepDesign: true }))
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('The current design was kept.')
  })

  it('no "Keep current design" when the printed text changed since that design', async () => {
    load([{ ...CAROUSEL, revision: 2, printedKey: 'k2', publications: [pub({ stage: 'draft', media: [{ url: 'a.png' }], mediaCount: 1, designPrintedKey: 'k1' })] }])
    await openItem()
    expect(screen.queryByTestId('keep-design')).not.toBeInTheDocument()
  })

  it('an edit that would withdraw a schedule is explained first and only saved once confirmed', async () => {
    const scheduled = approvedItem('scheduled', { status: 'scheduled', approvalState: 'design_approved', media: [{ url: 'a.png' }], mediaCount: 1 })
    load([scheduled])
    await openItem()
    api.updateSocialCalendarItem
      .mockRejectedValueOnce(Object.assign(new Error('Saving cancels the post scheduled for 9 Oct at 10:00 on Instagram.'), { status: 409, details: { code: 'SCHEDULE_WILL_BE_CANCELLED' } }))
      .mockResolvedValueOnce({ success: true, data: { approvalRevoked: true, scheduleCancelled: ['pub-1'], changed: ['caption'], item: serve({ ...scheduled, revision: 2, stage: 'draft', approvalId: null, caption: 'Changed', publications: [] }) } })
    type(screen.getByTestId('caption-input'), 'Changed')
    fireEvent.click(primary())
    expect(await screen.findByText('Saving cancels the post scheduled for 9 Oct at 10:00 on Instagram.')).toBeInTheDocument()
    expect(api.updateSocialCalendarItem).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Save and cancel schedule' }))
    await waitFor(() => expect(api.updateSocialCalendarItem).toHaveBeenLastCalledWith('proj-1', 'i1', expect.objectContaining({ caption: 'Changed', confirmUnschedule: true })))
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('The schedule was cancelled: the old version will not be published.')
  })
})

// ── remove and undo ──────────────────────────────────────────────────────────

describe('Calendar post — remove from calendar', () => {
  it('a draft is removed at once and can be brought back with Undo', async () => {
    load()
    await openItem()
    api.removeSocialCalendarItem.mockImplementation(async () => ({ success: true, data: { item: serve({ ...CAROUSEL, revision: 1, stage: 'removed', status: 'cancelled', locked: true }) } })) // the server locks a removed post
    api.restoreSocialCalendarItem.mockImplementation(async () => ({ success: true, data: { item: serve({ ...CAROUSEL, revision: 2 }) } }))
    fireEvent.click(screen.getByTestId('more-options-toggle'))
    fireEvent.click(screen.getByTestId('item-remove'))
    await waitFor(() => expect(api.removeSocialCalendarItem).toHaveBeenCalledWith('proj-1', 'i1', { expectedRevision: 0, confirmCancelSchedule: false }))
    const removed = await screen.findByTestId('item-removed')
    expect(screen.queryByTestId('item-locked')).not.toBeInTheDocument() // not "publishing or published"
    fireEvent.click(within(removed).getByTestId('item-undo-remove'))
    await waitFor(() => expect(api.restoreSocialCalendarItem).toHaveBeenCalledWith('proj-1', 'i1', { expectedRevision: 1 }))
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('The post is back in your calendar.')
  })

  it('removing a scheduled post asks to cancel the schedule explicitly', async () => {
    load([approvedItem('scheduled', { status: 'scheduled', approvalState: 'design_approved', media: [{ url: 'a.png' }], mediaCount: 1 })])
    await openItem()
    api.removeSocialCalendarItem
      .mockRejectedValueOnce(Object.assign(new Error('This post is scheduled for 9 Oct. Removing it cancels the schedule.'), { status: 409, details: { code: 'SCHEDULE_WILL_BE_CANCELLED' } }))
      .mockResolvedValueOnce({ success: true, data: { item: serve({ ...CAROUSEL, revision: 2, stage: 'removed' }) } })
    fireEvent.click(screen.getByTestId('more-options-toggle'))
    fireEvent.click(screen.getByTestId('item-remove'))
    fireEvent.click(await screen.findByRole('button', { name: 'Remove and cancel schedule' }))
    await waitFor(() => expect(api.removeSocialCalendarItem).toHaveBeenLastCalledWith('proj-1', 'i1', expect.objectContaining({ confirmCancelSchedule: true })))
  })
})

// ── schedule ─────────────────────────────────────────────────────────────────

describe('Calendar post — Schedule post', () => {
  const ready = () => approvedItem('ready_to_schedule', { media: [{ url: 'a.png' }], mediaCount: 1, approvalState: 'design_approved' })

  it('with no Instagram account it asks to connect, keeps the date/time/timezone, and returns to this post', async () => {
    load([ready()])
    await openItem()
    fireEvent.click(primary())
    const dialog = await screen.findByTestId('schedule-dialog')
    fireEvent.change(dialog.querySelector('#schedule-time'), { target: { value: '10:30' } })
    fireEvent.click(within(dialog).getByTestId('schedule-connect-button'))
    expect(router.push).toHaveBeenCalledWith('/app/social-media/connect-accounts')
    const kept = JSON.parse(window.sessionStorage.getItem('odito.social.resumeSchedule'))
    expect(kept).toMatchObject({ itemId: 'i1', platform: 'instagram', date: '2026-10-07', time: '10:30', timezone: 'Asia/Kolkata' })
    expect(api.scheduleSocialPublication).not.toHaveBeenCalled()
  })

  it('with the account connected it names the destination and schedules only after the confirmation, to that account', async () => {
    api.getSocialAccountsStatus.mockResolvedValue(statusResponse({ instagram: ACTIVE_INSTAGRAM }))
    load([ready()])
    await openItem()
    fireEvent.click(primary())
    const dialog = await screen.findByTestId('schedule-dialog')
    expect(await within(dialog).findByTestId('schedule-destination')).toHaveTextContent('(@acme_studio) on Instagram')
    fireEvent.change(dialog.querySelector('#schedule-time'), { target: { value: '10:30' } })
    expect(within(dialog).getByTestId('schedule-submit')).toBeDisabled()
    fireEvent.click(within(dialog).getByTestId('schedule-confirm-account'))
    api.scheduleSocialPublication.mockResolvedValue({ success: true, data: {} })
    fireEvent.click(within(dialog).getByTestId('schedule-submit'))
    await waitFor(() => expect(api.scheduleSocialPublication).toHaveBeenCalledTimes(1))
    const [pid, pubId, , timezone, accountId] = api.scheduleSocialPublication.mock.calls[0]
    expect([pid, pubId, timezone, accountId]).toEqual(['proj-1', 'pub-1', 'Asia/Kolkata', 'acc-ig-1'])
    expect(await screen.findByTestId('item-banner')).toHaveTextContent('Scheduled to')
  })
})
