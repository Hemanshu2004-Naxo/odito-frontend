import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { screen, fireEvent, waitFor, within, render } from '@testing-library/react'
import { renderWithClient } from '@/test-utils/socialMediaAI'
import { okResponse } from '@/test-utils/socialStudio'

const api = vi.hoisted(() => ({
  getDesignSlides: vi.fn(), regenerateDesignSlide: vi.fn(), reorderDesignSlides: vi.fn(), deleteDesignSlide: vi.fn(), getDesignJobs: vi.fn(),
}))
vi.mock('@/lib/apiService', () => ({ default: api }))
vi.mock('next/link', async () => (await import('@/test-utils/socialMediaAI')).nextLinkMock())

import { CarouselPreview } from './CarouselPreview'
import { CarouselSlidesPanel } from './CarouselSlidesPanel'
import { DesignProgress } from './DesignProgress'
import { stepsFor, currentStepIndex, doneMessage, trackDesignJob, pendingDesignJobs, settleDesignJob, SLIDE_LABEL } from '@/lib/socialMedia/designJobs'

const url = (k) => `https://media.example/${k}.jpg`
const KEYS = ['hook', 'p1', 'p2', 'p3', 'cta']
const media = KEYS.map((k) => ({ url: url(k), type: 'image' }))
const slide = (key, i, over = {}) => ({
  key, kind: key === 'hook' ? 'hook' : key === 'cta' ? 'cta' : 'point', position: i, status: 'ready', stage: null, url: url(key), inPost: true, headline: `Headline ${key}`, number: key.startsWith('p') ? Number(key.slice(1)) : null,
  qc: { score: 8, passed: true, retries: [], needsAttention: null }, ...over,
})
const slidesData = (over = {}) => ({
  designVersion: 3, approvalState: 'design_review', busy: false,
  generation: { id: 'g1', active: false, status: 'ready', phase: 'render', format: 'carousel', slides: KEYS.map((k, i) => slide(k, i, k === 'p2' ? { qc: { score: 6, passed: false, retries: ['picture'], needsAttention: { score: 6, failure: 'execution', reasons: ['the hands look wrong'] } } } : {})), ...over },
})

beforeEach(() => { Object.values(api).forEach((fn) => fn.mockReset()); window.localStorage.clear() })

describe('CarouselPreview', () => {
  it('shows one slide at a time with arrows, dots, the count and the slide order; wraps around', () => {
    render(<CarouselPreview slides={media.map((m, i) => ({ key: KEYS[i], url: m.url, needsAttention: i === 2 }))} />)
    expect(screen.getByTestId('carousel-count')).toHaveTextContent('1 / 5')
    expect(within(screen.getByTestId('carousel-dots')).getAllByRole('button')).toHaveLength(5)
    expect(within(screen.getByTestId('carousel-order')).getAllByRole('button')).toHaveLength(5)
    fireEvent.click(screen.getByTestId('carousel-next'))
    expect(screen.getByTestId('carousel-count')).toHaveTextContent('2 / 5')
    fireEvent.click(screen.getByLabelText('Go to slide 3'))
    expect(screen.getByTestId('carousel-count')).toHaveTextContent('3 / 5')
    expect(screen.getByTestId('carousel-attention')).toHaveTextContent('Needs attention')
    fireEvent.click(screen.getByTestId('carousel-prev')); fireEvent.click(screen.getByTestId('carousel-prev')); fireEvent.click(screen.getByTestId('carousel-prev'))
    expect(screen.getByTestId('carousel-count')).toHaveTextContent('5 / 5')
  })
})

describe('CarouselSlidesPanel (Content Approvals)', () => {
  const renderPanel = (props = {}) => renderWithClient(<CarouselSlidesPanel projectId="proj-1" publicationId="pub-1" media={media} versions={{ contentVersion: 1, designVersion: 3 }} approvalState="design_review" {...props} />)

  it('marks a slide that needs attention, with the QC reason', async () => {
    api.getDesignSlides.mockResolvedValue(okResponse(slidesData()))
    renderPanel()
    await screen.findByTestId('slide-controls')
    fireEvent.click(screen.getByLabelText('Go to slide 3'))
    expect(screen.getByTestId('slide-needs-attention')).toHaveTextContent('QC 6/10')
    expect(screen.getByTestId('slide-needs-attention')).toHaveTextContent('the hands look wrong')
    fireEvent.click(screen.getByLabelText('Go to slide 1'))
    expect(screen.queryByTestId('slide-needs-attention')).toBeNull()
  })

  it('"Regenerate this slide" sends the slide and the versions it saw', async () => {
    api.getDesignSlides.mockResolvedValue(okResponse(slidesData()))
    api.regenerateDesignSlide.mockResolvedValue(okResponse({ started: true, generation: { ...slidesData().generation, active: true, phase: 'slide', slideKey: 'p2', stage: 'image' } }))
    renderPanel()
    await screen.findByTestId('slide-controls')
    fireEvent.click(screen.getByLabelText('Go to slide 3'))
    fireEvent.click(screen.getByTestId('slide-regenerate'))
    expect(api.regenerateDesignSlide).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByTestId('slide-request-send'))
    await waitFor(() => expect(api.regenerateDesignSlide).toHaveBeenCalledWith('proj-1', { publicationId: 'pub-1', contentVersion: 1, designVersion: 3, slideKey: 'p2' }))
    expect(pendingDesignJobs('proj-1')).toHaveLength(1)
  })

  it('Regenerate this slide asks what the person wants; the description is sent as `instruction`; Cancel sends nothing', async () => {
    api.getDesignSlides.mockResolvedValue(okResponse(slidesData()))
    api.regenerateDesignSlide.mockResolvedValue(okResponse({ started: true }))
    renderPanel()
    await screen.findByTestId('slide-controls')
    fireEvent.click(screen.getByLabelText('Go to slide 2'))
    fireEvent.click(screen.getByTestId('slide-regenerate'))
    expect(await screen.findByText('What should slide 2 show?')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('slide-request-cancel'))
    expect(screen.queryByTestId('slide-request')).toBeNull()
    fireEvent.click(screen.getByTestId('slide-regenerate'))
    fireEvent.change(await screen.findByTestId('slide-request-input'), { target: { value: ' A laptop on a bright desk with a browser showing a website ' } })
    expect(screen.getByTestId('slide-request-send')).toHaveTextContent('Regenerate with my description')
    fireEvent.click(screen.getByTestId('slide-request-send'))
    await waitFor(() => expect(api.regenerateDesignSlide).toHaveBeenCalledTimes(1))
    expect(api.regenerateDesignSlide.mock.calls[0][1].instruction).toBe('A laptop on a bright desk with a browser showing a website')
  })

  it('Regenerate this slide can take a reference image: a wrong file is refused in the box, a good one is previewed and sent as `referenceImage`', async () => {
    api.getDesignSlides.mockResolvedValue(okResponse(slidesData()))
    api.regenerateDesignSlide.mockResolvedValue(okResponse({ started: true }))
    renderPanel()
    await screen.findByTestId('slide-controls')
    fireEvent.click(screen.getByLabelText('Go to slide 2'))
    fireEvent.click(screen.getByTestId('slide-regenerate'))
    const input = await screen.findByTestId('slide-reference-input')
    fireEvent.change(input, { target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] } })
    expect(await screen.findByTestId('slide-reference-error')).toHaveTextContent('Upload a JPG, PNG or WebP image.')
    fireEvent.change(input, { target: { files: [new File([new Uint8Array([137, 80, 78, 71])], 'look.png', { type: 'image/png' })] } })
    expect(await screen.findByTestId('slide-reference-preview')).toHaveTextContent('look.png')
    expect(screen.getByTestId('slide-request-send')).toHaveTextContent('Regenerate from my reference')
    fireEvent.click(screen.getByTestId('slide-request-send'))
    await waitFor(() => expect(api.regenerateDesignSlide).toHaveBeenCalledTimes(1))
    const sent = api.regenerateDesignSlide.mock.calls[0][1]
    expect(sent.referenceImage).toMatch(/^data:image\/png;base64,/)
    expect(sent).not.toHaveProperty('instruction')
  })

  it('removing the reference sends none', async () => {
    api.getDesignSlides.mockResolvedValue(okResponse(slidesData()))
    api.regenerateDesignSlide.mockResolvedValue(okResponse({ started: true }))
    renderPanel()
    await screen.findByTestId('slide-controls')
    fireEvent.click(screen.getByTestId('slide-regenerate'))
    fireEvent.change(await screen.findByTestId('slide-reference-input'), { target: { files: [new File([new Uint8Array([1])], 'look.webp', { type: 'image/webp' })] } })
    fireEvent.click(await screen.findByTestId('slide-reference-remove'))
    expect(screen.getByTestId('slide-request-send')).toHaveTextContent('Regenerate with a fresh picture')
    fireEvent.click(screen.getByTestId('slide-request-send'))
    await waitFor(() => expect(api.regenerateDesignSlide).toHaveBeenCalledTimes(1))
    expect(api.regenerateDesignSlide.mock.calls[0][1]).not.toHaveProperty('referenceImage')
  })

  it('moves a slide (the whole new order is sent) and deletes one only after a confirmation; at 2 slides delete is disabled', async () => {
    api.getDesignSlides.mockResolvedValue(okResponse(slidesData()))
    api.reorderDesignSlides.mockResolvedValue(okResponse({ designVersion: 4 }))
    api.deleteDesignSlide.mockResolvedValue(okResponse({ designVersion: 4 }))
    renderPanel()
    await screen.findByTestId('slide-controls')
    fireEvent.click(screen.getByLabelText('Go to slide 2'))
    fireEvent.click(screen.getByTestId('slide-move-right'))
    await waitFor(() => expect(api.reorderDesignSlides).toHaveBeenCalledWith('proj-1', { publicationId: 'pub-1', contentVersion: 1, designVersion: 3, order: ['hook', 'p2', 'p1', 'p3', 'cta'] }))
    fireEvent.click(screen.getByTestId('slide-delete'))
    expect(api.deleteDesignSlide).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Delete slide' }))
    await waitFor(() => expect(api.deleteDesignSlide).toHaveBeenCalled())
  })

  it('an APPROVED carousel asks first: any change sends it back to design review', async () => {
    api.getDesignSlides.mockResolvedValue(okResponse(slidesData({})))
    api.regenerateDesignSlide.mockResolvedValue(okResponse({ started: true }))
    renderPanel({ approvalState: 'design_approved' })
    await screen.findByTestId('slide-controls')
    fireEvent.click(screen.getByTestId('slide-regenerate'))
    fireEvent.click(await screen.findByTestId('slide-request-send'))
    expect(await screen.findByText(/goes back to design review and needs approval again/)).toBeInTheDocument()
    expect(api.regenerateDesignSlide).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(api.regenerateDesignSlide).toHaveBeenCalled())
  })

  it('two slides: delete is disabled', async () => {
    const two = slidesData({ slides: [slide('hook', 0), slide('cta', 1)] })
    api.getDesignSlides.mockResolvedValue(okResponse(two))
    renderWithClient(<CarouselSlidesPanel projectId="proj-1" publicationId="pub-1" media={[{ url: url('hook'), type: 'image' }, { url: url('cta'), type: 'image' }]} versions={{ contentVersion: 1, designVersion: 3 }} approvalState="design_review" />)
    await screen.findByTestId('slide-controls')
    expect(screen.getByTestId('slide-delete')).toBeDisabled()
  })

  it('the post\'s images are from an older version than the slides (same count, other URLs): plain preview, no crash, no controls', async () => {
    // the slides query refetches at once; the post list can still hold the previous design version's images for a moment
    api.getDesignSlides.mockResolvedValue(okResponse(slidesData()))
    const old = KEYS.map((k) => ({ url: `https://media.example/old-${k}.jpg`, type: 'image' }))
    renderPanel({ media: old })
    await waitFor(() => expect(api.getDesignSlides).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByTestId('carousel-count')).toHaveTextContent('1 / 5'))
    expect(screen.queryByTestId('slide-controls')).toBeNull()
  })

  it('one image of the post has no matching slide: no controls (a slide key would be guessed), no crash', async () => {
    api.getDesignSlides.mockResolvedValue(okResponse(slidesData()))
    renderPanel({ media: media.map((m, i) => (i === 2 ? { url: 'https://media.example/other.jpg', type: 'image' } : m)) })
    await waitFor(() => expect(api.getDesignSlides).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByTestId('carousel-count')).toHaveTextContent('1 / 5'))
    expect(screen.queryByTestId('slide-controls')).toBeNull()
  })
})

describe('SLIDE_LABEL', () => {
  it('names hook, CTA and point slides, and never throws on a missing slide', () => {
    expect(SLIDE_LABEL({ kind: 'hook' })).toBe('Hook')
    expect(SLIDE_LABEL({ kind: 'cta' })).toBe('CTA')
    expect(SLIDE_LABEL({ kind: 'point', number: 2 })).toBe('2')
    expect(SLIDE_LABEL({ key: 'p3' })).toBe('3')
    expect(SLIDE_LABEL(undefined)).toBe('')
    expect(SLIDE_LABEL({})).toBe('')
  })
})

describe('DesignProgress and the job helpers', () => {
  it('shows the carousel stages from the server (Writing concept -> Hook image -> Slides -> Quality check) and a chip per slide', () => {
    const generation = { active: true, status: 'generating', phase: 'render', format: 'carousel', stage: 'slides', slides: [slide('hook', 0), { ...slide('p1', 1), status: 'generating', stage: 'image' }, { ...slide('p2', 2), status: 'pending' }] }
    render(<DesignProgress generation={generation} />)
    expect(screen.getByTestId('design-step-concept')).toHaveAttribute('data-state', 'done')
    expect(screen.getByTestId('design-step-hook')).toHaveAttribute('data-state', 'done')
    expect(screen.getByTestId('design-step-slides')).toHaveAttribute('data-state', 'current')
    expect(screen.getByTestId('design-step-quality')).toHaveAttribute('data-state', 'pending')
    expect(screen.getByTestId('slide-chip-p1')).toHaveAttribute('data-status', 'generating')
    expect(screen.getByText(/You can leave this page/)).toBeInTheDocument()
  })

  it('names the steps per job, and words the "done" message', () => {
    expect(stepsFor({ phase: 'compare' }).map((s) => s.label)).toEqual(['Writing concepts', 'Preview images'])
    expect(stepsFor({ phase: 'render', format: 'single' }).map((s) => s.key)).toEqual(['concept', 'image', 'quality'])
    expect(currentStepIndex({ active: false, status: 'ready', phase: 'render', format: 'carousel' })).toBe(4)
    expect(doneMessage({ status: 'ready', phase: 'render', format: 'carousel', slides: 7, needsAttention: 0 }, 'Design').text).toMatch(/7-slide carousel is ready/)
    expect(doneMessage({ status: 'ready', phase: 'render', format: 'carousel', slides: 7, needsAttention: 2 }, 'Design').text).toMatch(/2 slides need attention/)
    trackDesignJob({ projectId: 'p', publicationId: 'a', label: 'X' })
    expect(pendingDesignJobs('p')).toHaveLength(1)
    settleDesignJob('p', 'a')
    expect(pendingDesignJobs('p')).toHaveLength(0)
  })
})
