import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// apiService reads NEXT_PUBLIC_API_URL at import time via apiConfig.
vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.test.local/api')

const { default: apiService } = await import('./apiService')

/**
 * generateSocialAIDesign: the REAL request body (no mocked apiService). The component tests replace apiService, so a field the
 * component passes but this method drops was invisible to them (2026-12-09: the reference image never reached the server).
 */

let fetchMock

beforeEach(() => {
  localStorage.setItem('token', 'jwt-123')
  fetchMock = vi.fn(() => Promise.resolve({ ok: true, status: 202, json: () => Promise.resolve({ success: true, data: {} }), headers: new Headers() }))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

const bodyOf = () => JSON.parse(fetchMock.mock.calls[0][1].body)

describe('generateSocialAIDesign', () => {
  it('sends the reference image, the description and the format to /social/ai-design/generate', async () => {
    const referenceImage = 'data:image/png;base64,iVBORw0KGgo='
    await apiService.generateSocialAIDesign('proj-1', { publicationId: 'pub-1', contentVersion: 3, replaceApproved: false, format: 'single', instruction: 'warm light', referenceImage })
    const [url, opts] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.test.local/api/social/ai-design/generate')
    expect(opts.method).toBe('POST')
    expect(bodyOf()).toEqual({ projectId: 'proj-1', publicationId: 'pub-1', contentVersion: 3, replaceApproved: false, format: 'single', instruction: 'warm light', referenceImage })
  })

  it('sends dropReference only when it is true', async () => {
    await apiService.generateSocialAIDesign('proj-1', { publicationId: 'pub-1', contentVersion: 3, dropReference: true })
    expect(bodyOf().dropReference).toBe(true)
    fetchMock.mockClear()
    await apiService.generateSocialAIDesign('proj-1', { publicationId: 'pub-1', contentVersion: 3, dropReference: 'yes' })
    expect(bodyOf()).not.toHaveProperty('dropReference')
  })

  it('sends no referenceImage key when there is none', async () => {
    await apiService.generateSocialAIDesign('proj-1', { publicationId: 'pub-1', contentVersion: 3 })
    expect(bodyOf()).not.toHaveProperty('referenceImage')
    expect(bodyOf()).not.toHaveProperty('instruction')
  })
})

describe('regenerateDesignSlide', () => {
  it('sends the reference image and the description to /social/ai-design/slides/regenerate', async () => {
    const referenceImage = 'data:image/png;base64,iVBORw0KGgo='
    await apiService.regenerateDesignSlide('proj-1', { publicationId: 'pub-1', contentVersion: 1, designVersion: 3, slideKey: 'p2', instruction: 'warm light', referenceImage })
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test.local/api/social/ai-design/slides/regenerate')
    expect(bodyOf()).toEqual({ projectId: 'proj-1', publicationId: 'pub-1', contentVersion: 1, designVersion: 3, slideKey: 'p2', instruction: 'warm light', referenceImage })
  })

  it('sends no referenceImage key when there is none', async () => {
    await apiService.regenerateDesignSlide('proj-1', { publicationId: 'pub-1', contentVersion: 1, designVersion: 3, slideKey: 'p2' })
    expect(bodyOf()).not.toHaveProperty('referenceImage')
  })
})
