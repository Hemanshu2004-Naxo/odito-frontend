import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { screen, waitFor, fireEvent, within } from '@testing-library/react'
import { renderWithClient, businessProfileData, apiError } from '@/test-utils/socialMediaAI'

const api = vi.hoisted(() => ({ getSocialBusinessProfile: vi.fn(), updateSocialBusinessProfile: vi.fn(), listSocialProducts: vi.fn() }))
vi.mock('@/lib/apiService', () => ({ default: api }))
vi.mock('@/contexts/ProjectContext', () => ({ useProject: () => ({ activeProjectId: 'proj-1', activeProject: { _id: 'proj-1' }, projects: [], setActiveProject: vi.fn() }) }))
vi.mock('next/link', async () => (await import('@/test-utils/socialMediaAI')).nextLinkMock())

import { BrandKitSettings } from './BrandKitSettings'
import { StrategyInputs } from './StrategyInputs'
import { BusinessProfileScreen } from './BusinessProfileScreen'

const LEGACY = {
  exists: true,
  audience: { primary: 'Families', secondary: ['Retirees'] },
  toneOfVoice: { primary: 'Warm', secondary: ['Calm'] },
  uniqueSellingPoints: ['Open late'], additionalInstructions: 'No emojis', prohibitedPhrases: ['cheapest'],
  goals: ['More bookings'], contentPillars: ['Tips'], competitors: [{ name: 'Rival', website: null }],
  offers: [{ name: 'Free check-up', description: 'First visit free', url: null }],
  brand: { name: 'Acme Smiles', description: 'Kind dentistry.', voice: 'Friendly', personality: ['calm'], keyMessages: ['Open late', 'Gentle care'], preferredWords: ['gentle'], tagline: 'Smile more', primaryColor: '#112233' },
}
const load = (editable = {}) => api.getSocialBusinessProfile.mockResolvedValue(businessProfileData({ google: true, editable }))
const renderKit = async () => { const r = renderWithClient(<BrandKitSettings projectId="proj-1" />); await screen.findByTestId('brand-kit'); return r }
const sent = () => api.updateSocialBusinessProfile.mock.calls.at(-1)[1]
const save = () => fireEvent.click(screen.getByTestId('brandkit-save'))

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset())
  api.listSocialProducts.mockResolvedValue({ success: true, data: { products: [], total: 0, limit: 100 } })
})
afterEach(() => vi.restoreAllMocks())

describe('Brand Kit — empty project', () => {
  it('loads with every field empty and optional, nothing to save, and no invented brand values', async () => {
    load()
    await renderKit()
    for (const id of ['bk-primaryColor', 'bk-secondaryColor', 'bk-accentColor', 'bk-voiceNotes', 'bk-tagline', 'bk-whyChooseUs', 'bk-prohibitedPhrases']) expect(document.getElementById(id), id).toHaveValue('')
    expect(screen.getByLabelText('Heading font')).toHaveValue('') // Default (Poppins)
    expect(screen.getByTestId('brandkit-save')).toBeDisabled()
    expect(screen.queryByTestId('brandkit-previous')).not.toBeInTheDocument()
    expect(document.querySelectorAll('[aria-required="true"], [required]')).toHaveLength(0)
    expect(screen.getAllByTestId('brand-preview-name')[0]).toHaveTextContent('Acme Dental')
    expect(screen.getByTestId('brandkit-tone')).toHaveTextContent('Not added yet')
  })
})

describe('Brand Kit — existing project', () => {
  it('every old value is visible: merged ones combined in their new field, removed ones under "Previously saved"', async () => {
    load(LEGACY)
    await renderKit()
    expect(document.getElementById('bk-voiceNotes')).toHaveValue('Friendly\nCalm') // voice + tone notes + personality ("calm" repeats "Calm", so it appears once)
    expect(document.getElementById('bk-whyChooseUs')).toHaveValue('Open late\nGentle care')
    expect(screen.getByTestId('bk-whyChooseUs-merged')).toHaveTextContent('Combined from your earlier Brand Kit fields')
    fireEvent.click(screen.getByRole('button', { name: 'Advanced' }))
    expect(document.getElementById('bk-aiNotes')).toHaveValue('No emojis\nPreferred words: gentle')
    expect(document.getElementById('bk-tagline')).toHaveValue('Smile more')
    expect(document.getElementById('bk-prohibitedPhrases')).toHaveValue('cheapest')
    expect(document.getElementById('bk-primaryColor')).toHaveValue('#112233')
    expect(screen.getByTestId('brandkit-tone')).toHaveTextContent('Warm')
    const previous = screen.getByTestId('brandkit-previous')
    expect(within(previous).getByTestId('previous-brandName')).toHaveTextContent('Acme Smiles')
    expect(within(previous).getByTestId('previous-brandDescription')).toHaveTextContent('Kind dentistry.')
    expect(within(previous).getByTestId('previous-otherAudiences')).toHaveTextContent('Retirees')
    // goals / pillars / competitors / offers are not here any more, but a note says where they are
    for (const gone of ['Goals', 'Content pillars', 'Brand name', 'Other audiences', 'Key messages']) expect(screen.queryByLabelText(gone)).not.toBeInTheDocument()
    expect(within(screen.getByTestId('brandkit-moved-note')).getByRole('link', { name: 'AI Strategy' })).toHaveAttribute('href', '/app/social-media/ai-strategy#strategy-inputs')
  })

  it('ONE Save sends only the changed fields; a cleared merged field is sent as "" so it stays cleared', async () => {
    load(LEGACY)
    const after = businessProfileData({ google: true, editable: { ...LEGACY, brand: { ...LEGACY.brand, whyChooseUs: '', tagline: 'Brighter smiles' } } })
    api.updateSocialBusinessProfile.mockResolvedValue(after)
    await renderKit()
    api.getSocialBusinessProfile.mockResolvedValue(after) // the refetch after the save returns what the server stored
    fireEvent.change(document.getElementById('bk-whyChooseUs'), { target: { value: '' } })
    fireEvent.change(document.getElementById('bk-tagline'), { target: { value: 'Brighter smiles' } })
    save()
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalledTimes(1))
    expect(sent()).toEqual({ brand: { whyChooseUs: '', tagline: 'Brighter smiles' } })
    expect(await screen.findByTestId('brandkit-saved')).toHaveTextContent('Changes saved.')
    // after the save the cleared field stays empty (the old selling points do not come back)
    expect(document.getElementById('bk-whyChooseUs')).toHaveValue('')
  })

  it('colours: hex is validated beside the field, the preview updates live and says "Unsaved preview"; a bad hex is not sent', async () => {
    load(LEGACY)
    api.updateSocialBusinessProfile.mockResolvedValue(businessProfileData({ google: true, editable: LEGACY }))
    await renderKit()
    expect(screen.queryByTestId('brand-preview-unsaved')).not.toBeInTheDocument()
    fireEvent.change(document.getElementById('bk-accentColor'), { target: { value: '#AA00FF' } })
    expect(screen.getAllByTestId('brand-preview-unsaved')[0]).toHaveTextContent('Unsaved preview')
    expect(screen.getAllByTestId('brand-preview-accent')[0]).toHaveStyle({ background: '#AA00FF' })
    fireEvent.change(document.getElementById('bk-primaryColor'), { target: { value: '#12' } })
    fireEvent.blur(document.getElementById('bk-primaryColor'))
    expect(screen.getByText('Use a hex colour like #1A2B3C.')).toBeInTheDocument()
    save()
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sent()).toEqual({ brand: { accentColor: '#AA00FF' } })
    expect(document.getElementById('bk-primaryColor')).toHaveValue('#12') // kept so it can be fixed
  })

  it('a chosen font is saved with Save changes', async () => {
    load(LEGACY)
    api.updateSocialBusinessProfile.mockResolvedValue(businessProfileData({ google: true, editable: LEGACY }))
    await renderKit()
    fireEvent.change(screen.getByLabelText('Heading font'), { target: { value: 'Montserrat' } })
    expect(screen.getAllByTestId('brand-preview-name')[0].style.fontFamily).toMatch(/^"Montserrat", .*sans-serif$/)
    save()
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sent()).toEqual({ brand: { fontHeading: 'Montserrat' } })
  })

  it('a failed save says so and keeps what was typed', async () => {
    load(LEGACY)
    api.updateSocialBusinessProfile.mockRejectedValue(apiError('Server unavailable', { status: 503 }))
    await renderKit()
    fireEvent.change(document.getElementById('bk-voiceNotes'), { target: { value: 'Calm and kind' } })
    save()
    expect(await screen.findByTestId('brandkit-save-error')).toHaveTextContent('Server unavailable')
    expect(document.getElementById('bk-voiceNotes')).toHaveValue('Calm and kind')
  })

  it('leaving with unsaved changes through a link asks first', async () => {
    load(LEGACY)
    await renderKit()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    fireEvent.change(document.getElementById('bk-tagline'), { target: { value: 'Changed' } })
    expect(fireEvent.click(within(screen.getByTestId('brandkit-tone')).getByRole('link'))).toBe(false)
    expect(confirm).toHaveBeenCalledTimes(1)
  })
})

describe('Brand Kit — previously saved', () => {
  it('Move to Business Profile confirms before replacing, then moves the value and clears the old field', async () => {
    load(LEGACY)
    api.updateSocialBusinessProfile.mockResolvedValue(businessProfileData({ google: true, editable: LEGACY }))
    await renderKit()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const row = screen.getByTestId('previous-brandName')
    fireEvent.click(within(row).getByRole('button', { name: 'Move to Business Profile' }))
    expect(confirm.mock.calls[0][0]).toMatch(/replace your business name "Acme Dental" with "Acme Smiles"/)
    expect(api.updateSocialBusinessProfile).not.toHaveBeenCalled()
    fireEvent.click(within(row).getByRole('button', { name: 'Move to Business Profile' }))
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalledTimes(1))
    expect(sent()).toEqual({ overrides: { businessName: 'Acme Smiles' }, brand: { name: null } })
  })

  it('Remove confirms, then clears only that value; with nothing left the area is hidden', async () => {
    load(LEGACY)
    const after = businessProfileData({ google: true, editable: { ...LEGACY, audience: { primary: 'Families', secondary: [] }, brand: { ...LEGACY.brand, name: null, description: null } } })
    api.updateSocialBusinessProfile.mockResolvedValue(after)
    await renderKit()
    api.getSocialBusinessProfile.mockResolvedValue(after)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fireEvent.click(within(screen.getByTestId('previous-otherAudiences')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sent()).toEqual({ audience: { secondary: null } })
    await waitFor(() => expect(screen.queryByTestId('brandkit-previous')).not.toBeInTheDocument())
  })
})

describe('Moved fields save in their new place', () => {
  it('AI Strategy: goals, pillars and competitors load and save (only those three); generated ones are suggested, never added by themselves', async () => {
    load(LEGACY)
    api.updateSocialBusinessProfile.mockResolvedValue(businessProfileData({ google: true, editable: LEGACY }))
    renderWithClient(<StrategyInputs projectId="proj-1" strategy={{ goals: [{ goal: 'More bookings' }, { goal: 'More reviews' }], contentPillars: [{ name: 'Tips' }, { name: 'Meet the team' }] }} />)
    expect(await screen.findByLabelText('Goals')).toHaveValue('More bookings')
    expect(screen.getByLabelText('Content pillars')).toHaveValue('Tips')
    expect(screen.getByLabelText('Competitors 1 Name')).toHaveValue('Rival')
    const goalChips = within(screen.getByTestId('suggest-goals')).getAllByRole('button')
    expect(goalChips.map((b) => b.textContent)).toEqual(['More reviews'])
    expect(screen.getByTestId('strategy-inputs-save')).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Add pillar “Meet the team”' }))
    expect(screen.getByLabelText('Content pillars')).toHaveValue('Tips\nMeet the team')
    fireEvent.click(screen.getByTestId('strategy-inputs-save'))
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sent()).toEqual({ goals: ['More bookings'], contentPillars: ['Tips', 'Meet the team'], competitors: [{ name: 'Rival', website: null }] })
  })

  it('Business Profile › What you offer: offers load and save on their own (only `offers`)', async () => {
    load({ ...LEGACY, businessModel: 'service' })
    api.updateSocialBusinessProfile.mockResolvedValue(businessProfileData({ google: true, editable: LEGACY }))
    renderWithClient(<BusinessProfileScreen />)
    const offers = await screen.findByTestId('offers')
    expect(within(offers).getByLabelText('Offers 1 Name')).toHaveValue('Free check-up')
    fireEvent.click(within(offers).getByRole('button', { name: 'Add an offer' }))
    fireEvent.change(within(offers).getByLabelText('Offers 2 Name'), { target: { value: 'Whitening deal' } })
    fireEvent.click(within(offers).getByTestId('offers-save'))
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sent()).toEqual({ offers: [{ name: 'Free check-up', description: 'First visit free', url: null }, { name: 'Whitening deal', description: '', url: null }] })
  })
})
