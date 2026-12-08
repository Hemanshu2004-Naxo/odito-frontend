import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { screen, fireEvent, waitFor } from '@testing-library/react'
import { renderWithClient } from '@/test-utils/socialMediaAI'
import { studioState } from '@/test-utils/socialStudio'

const api = vi.hoisted(() => ({ uploadSocialBrandFont: vi.fn(), deleteSocialBrandFont: vi.fn() }))
vi.mock('@/lib/apiService', () => ({ default: api }))
vi.mock('next/link', async () => (await import('@/test-utils/socialMediaAI')).nextLinkMock())

import { BrandFontField, fontFileProblem } from './BrandFontsCard'
import { ConceptStudio } from './studio/ConceptStudio'
import { fontState } from '@/lib/socialMedia/brandKitForm'

const FAMILIES = ['Poppins', 'Montserrat', 'Inter', 'DM Sans']
const UPLOADED_BOLD = { regular: null, bold: { family: 'Gotham', format: 'ttf', size: 74_000, uploadedAt: '2026-11-17T10:00:00.000Z' } }
const fontFile = (name = 'Brand-Bold.ttf', size = 70_000) => new File([new Uint8Array(size)], name, { type: 'font/ttf' })
const field = (props = {}) => renderWithClient(<BrandFontField projectId="proj-1" role="heading" label="Heading font" value="" onChange={() => {}} uploaded={null} families={FAMILIES} fallback="Poppins" {...props} />)

beforeEach(() => { Object.values(api).forEach((fn) => fn.mockReset()) })

describe('Brand fonts — one control per role', () => {
  it('priority is uploaded font > chosen font > default', () => {
    expect(fontState({ name: 'Inter', uploadedFamily: 'Gotham', families: FAMILIES })).toMatchObject({ mode: 'uploaded', family: 'Gotham' })
    expect(fontState({ name: 'inter', families: FAMILIES })).toMatchObject({ mode: 'chosen', family: 'Inter', choice: 'Inter' })
    expect(fontState({ name: 'Roboto', families: FAMILIES })).toMatchObject({ mode: 'unsupported', family: 'Poppins', choice: 'Roboto' })
    expect(fontState({ name: '', families: FAMILIES })).toMatchObject({ mode: 'default', family: 'Poppins' })
  })

  it('offers only the fonts the renderer ships, plus the default; choosing one reports it (saved with Save changes)', () => {
    const onChange = vi.fn()
    field({ onChange })
    const select = screen.getByLabelText('Heading font')
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['Default (Poppins)', ...FAMILIES])
    fireEvent.change(select, { target: { value: 'Inter' } })
    expect(onChange).toHaveBeenCalledWith('Inter')
    expect(api.uploadSocialBrandFont).not.toHaveBeenCalled()
  })

  it('a saved name the renderer does not ship says the default is used instead', () => {
    field({ value: 'Roboto' })
    expect(screen.getByLabelText('Heading font')).toHaveValue('Roboto')
    expect(screen.getByTestId('brand-font-heading-note')).toHaveTextContent('Designs cannot draw “Roboto”, so they use Poppins')
  })

  it('with an uploaded file, that font is used and the chooser is replaced by a note', () => {
    field({ value: 'Gotham', uploaded: UPLOADED_BOLD })
    expect(screen.getByTestId('brand-font-heading-uploaded')).toHaveTextContent('Your uploaded font Gotham is used')
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByTestId('brand-font-heading-bold')).toHaveTextContent('Gotham · TTF · 72 KB')
    expect(screen.getByTestId('brand-font-heading-regular')).toHaveTextContent('No file uploaded')
  })

  it('uploads Regular for the role; a non-font file is refused before upload', async () => {
    api.uploadSocialBrandFont.mockResolvedValue({ success: true, data: null })
    field()
    fireEvent.click(screen.getByLabelText('Upload heading font regular'))
    fireEvent.change(screen.getByTestId('brand-font-heading-input'), { target: { files: [fontFile('logo.png')] } })
    expect(await screen.findByText('Upload a TTF, OTF or WOFF2 font file.')).toBeInTheDocument()
    expect(api.uploadSocialBrandFont).not.toHaveBeenCalled()
    fireEvent.click(screen.getByLabelText('Upload heading font regular'))
    fireEvent.change(screen.getByTestId('brand-font-heading-input'), { target: { files: [fontFile('Head-Regular.otf')] } })
    await waitFor(() => expect(api.uploadSocialBrandFont).toHaveBeenCalledWith('proj-1', expect.any(File), { role: 'heading', weight: 'regular' }, undefined))
  })

  it('removes an uploaded font', async () => {
    api.deleteSocialBrandFont.mockResolvedValue({ success: true, data: null })
    field({ uploaded: UPLOADED_BOLD })
    fireEvent.click(screen.getByLabelText('Remove heading font bold'))
    await waitFor(() => expect(api.deleteSocialBrandFont).toHaveBeenCalledWith('proj-1', { role: 'heading', weight: 'bold' }))
  })

  it('checks extension and size in the browser', () => {
    expect(fontFileProblem(fontFile('a.woff2'))).toBeNull()
    expect(fontFileProblem(fontFile('a.woff'))).toMatch(/TTF, OTF or WOFF2/)
    expect(fontFileProblem(fontFile('a.ttf', 6 * 1024 * 1024))).toMatch(/5 MB/)
  })
})

describe('Creative Studio says when a brand font cannot be used', () => {
  it('names the unavailable font and links to the Brand Kit', () => {
    const studio = studioState({ pipeline: 'concept', formats: { single: { allowed: true }, carousel: { allowed: false, points: 0, reason: 'x' } }, costs: { post: { usd: 0 }, month: { usd: 0 } }, brand: { ...studioState().brand, fonts: { heading: 'Gotham', body: null, unavailable: ['Gotham'] } } })
    renderWithClient(<ConceptStudio projectId="proj-1" publicationId="pub-1" studio={studio} />)
    expect(screen.getByTestId('brand-font-unavailable')).toHaveTextContent('“Gotham” is not available to the designer')
    expect(screen.getByRole('link', { name: /Upload the font file in Brand Kit/ })).toHaveAttribute('href', '/app/social-media/settings?tab=brand-kit')
  })
})
