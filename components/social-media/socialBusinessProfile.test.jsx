import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { screen, waitFor, fireEvent, within } from '@testing-library/react'
import { renderWithClient, businessProfileData, fact, apiError, EMPTY_EDITABLE_PROFILE } from '@/test-utils/socialMediaAI'

const api = vi.hoisted(() => ({ getSocialBusinessProfile: vi.fn(), updateSocialBusinessProfile: vi.fn() }))
vi.mock('@/lib/apiService', () => ({ default: api }))

let project = { _id: 'proj-1', project_name: 'Acme' }
vi.mock('@/contexts/ProjectContext', () => ({
  useProject: () => ({ activeProject: project, activeProjectId: project ? project._id : null, projects: project ? [project] : [], setActiveProject: vi.fn() }),
}))
vi.mock('next/link', async () => (await import('@/test-utils/socialMediaAI')).nextLinkMock())

import { BusinessProfileScreen } from './BusinessProfileScreen'
import { BrandKitSettings } from './BrandKitSettings'
import { useProject } from '@/contexts/ProjectContext'

// The Brand Kit moved from Business Profile to Settings -> Brand kit; the combined view keeps the old page's surface.
function BrandKitTab() { return <BrandKitSettings projectId={useProject().activeProjectId} /> }
function ProfileAndBrandKit() { return <><BusinessProfileScreen /><BrandKitTab /></> }

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset())
  project = { _id: 'proj-1', project_name: 'Acme' }
})

const load = (opts) => api.getSocialBusinessProfile.mockResolvedValue(businessProfileData(opts))
const renderSettings = () => renderWithClient(<ProfileAndBrandKit />)
const renderProfile = () => renderWithClient(<BusinessProfileScreen />)
const renderBrand = () => renderWithClient(<BrandKitTab />)
const editor = (section) => screen.getByTestId(`editor-${section}`)
// "How Social AI sees your business" starts collapsed on Business Profile: open it to read the resolved facts
const openView = async () => { fireEvent.click(await screen.findByRole('button', { name: 'How Social AI sees your business' })) }

describe('Business profile — real data', () => {
  it('shows the REAL resolved business facts, each with its source, and the logo found by the shared resolver', async () => {
    load({ google: true })
    renderSettings()
    await openView()
    expect(await screen.findByTestId('fact-name-value')).toHaveTextContent('Acme Dental')
    expect(api.getSocialBusinessProfile).toHaveBeenCalledWith('proj-1')
    const name = screen.getByTestId('fact-name')
    expect(within(name).getByTestId('source-badge')).toHaveAttribute('data-source', 'google_business_profile')
    expect(screen.getByTestId('fact-phone-value')).toHaveTextContent('+91 20 5550100')
    expect(screen.getByTestId('fact-hours-value')).toHaveTextContent('2 weekly opening periods on Google')
    expect(screen.getByTestId('fact-rating-value')).toHaveTextContent('4.6 / 5 · 120 reviews')
    expect(within(screen.getByTestId('fact-location')).getByTestId('source-badge')).toHaveAttribute('data-source', 'google_business_profile')
    expect(within(screen.getByTestId('fact-logo')).getByTestId('source-badge')).toHaveAttribute('data-source', 'website_extraction')
  })

  it('a fact nobody has is simply not listed — no "Not available" row, nothing invented', async () => {
    load({ google: false })
    renderProfile()
    await openView()
    expect(await screen.findByTestId('fact-name-value')).toHaveTextContent('Acme Dental')
    for (const id of ['fact-phone', 'fact-rating', 'fact-hours', 'fact-description']) expect(screen.queryByTestId(id), id).not.toBeInTheDocument()
    expect(screen.getByTestId('resolved-facts').textContent).not.toMatch(/Not available/)
    expect(within(screen.getByTestId('fact-location')).getByTestId('source-badge')).toHaveAttribute('data-source', 'verified_business')
  })

  it('NO dummy defaults appear anywhere (the old Sapphire / Nashik / digital-marketing / brand-kit sample values are gone)', async () => {
    load({ google: false })
    renderSettings()
    await openView()
    await screen.findByTestId('fact-name-value')
    // the audience field's example ("... in Nashik ...") is the wording the product asked for, not a value: leave it out
    const text = document.body.textContent.replace(/Small business owners in Nashik who need more leads/g, '') + Array.from(document.querySelectorAll('input,textarea')).map((i) => i.value).join(' ')
    for (const dummy of [/Sapphire/i, /Nashik/i, /digital-marketing/i, /sapphiredigitalagency/i, /#0F2D6B/i, /#7C3AED/i, /Helpful and confident/i]) {
      expect(text).not.toMatch(dummy)
    }
  })

  it('Google-managed facts are READ-ONLY: the facts card has no inputs; the only inputs are the Social AI fields', async () => {
    load({ google: true })
    renderProfile()
    await openView()
    const facts = await screen.findByTestId('resolved-facts')
    expect(facts.querySelectorAll('input, textarea, select')).toHaveLength(0)
    expect(screen.getAllByRole('textbox', { name: /^Business name/ })).toHaveLength(1) // the one Essentials field, a Social AI value only
    expect(screen.getByTestId('data-sources')).toHaveTextContent(/never change your Google Business Profile/i)
  })
})

describe('Business profile — Google Business Profile is a DATA SOURCE here, not a connection card', () => {
  it('shows the source order and the connection state in one read-only line, and sends the user to Connect Accounts to manage it', async () => {
    load({ google: true })
    renderSettings()
    await openView()
    const line = await screen.findByTestId('data-sources')
    expect(line).toHaveTextContent('your own values, then Google Business Profile (Connected, last synced')
    expect(line).toHaveTextContent('then your project and website')
    expect(within(line).getByRole('link', { name: 'Connect Accounts' })).toHaveAttribute('href', '/app/social-media/connect-accounts')
    // the connection card itself belongs to Connect Accounts
    expect(screen.queryByTestId('gbp-status')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Google Business Profile$/ })).not.toBeInTheDocument()
  })

  it('NOT CONNECTED: says so and still shows the project data', async () => {
    load({ google: false })
    renderSettings()
    await openView()
    expect(await screen.findByTestId('data-sources')).toHaveTextContent('Google Business Profile (Not connected)')
    expect(screen.getByTestId('fact-name-value')).toHaveTextContent('Acme Dental')
    expect(screen.queryByTestId('gbp-status')).not.toBeInTheDocument()
  })

  it('EXPIRED and a CHANGED LOCATION are reported honestly in the line (managing them happens in Connect Accounts)', async () => {
    load({ google: true, googleStatus: { connected: false, connectionStatus: 'expired' } })
    const { unmount } = renderSettings()
    await openView()
    expect(await screen.findByTestId('data-sources')).toHaveTextContent('Reconnect required')
    unmount()
    load({ google: true, googleStatus: { connectionStatus: 'revoked', connected: false } })
    renderSettings()
    await openView()
    expect(await screen.findByTestId('data-sources')).toHaveTextContent('Disconnected')
  })

  it('the source tag beside each field tells Google / project apart', async () => {
    const tag = (id) => within(document.querySelector(`label[for="${id}"]`).parentElement).getByTestId('source-badge')
    load({ google: true })
    const { unmount } = renderProfile()
    await screen.findByTestId('business-profile-page')
    expect(tag('bp-businessName')).toHaveAttribute('data-source', 'google_business_profile')
    expect(tag('bp-businessName')).toHaveTextContent('Google')
    unmount()
    load({ google: false })
    renderProfile()
    await screen.findByTestId('business-profile-page')
    expect(tag('bp-businessName')).toHaveAttribute('data-source', 'seo_project')
    expect(tag('bp-businessName')).toHaveTextContent('Odito project')
  })
})

describe('Business profile — states', () => {
  it('LOADING: skeletons, then content', async () => {
    api.getSocialBusinessProfile.mockReturnValue(new Promise(() => {}))
    renderProfile()
    expect(screen.getByTestId('profile-loading')).toBeInTheDocument()
    expect(screen.queryByTestId('resolved-facts')).not.toBeInTheDocument()
  })

  it('ERROR: shows the failure with a working retry — no sample data as a fallback', async () => {
    api.getSocialBusinessProfile.mockRejectedValueOnce(apiError('Failed to load the business profile', { status: 500 }))
    renderProfile()
    expect(await screen.findByTestId('profile-error')).toHaveTextContent('Failed to load the business profile')
    load({ google: true })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText(/Business name/)).toHaveValue('Acme Dental')
  })

  it('NO PROJECT: asks for a project and requests nothing', () => {
    project = null
    renderProfile()
    expect(screen.getByTestId('profile-no-project')).toBeInTheDocument()
    expect(api.getSocialBusinessProfile).not.toHaveBeenCalled()
  })

  it('the query is project-scoped: another project refetches for ITS id', async () => {
    load({ google: true })
    const { unmount } = renderProfile()
    await screen.findByTestId('business-profile-page')
    unmount()
    project = { _id: 'proj-2', project_name: 'Other' }
    renderProfile()
    await waitFor(() => expect(api.getSocialBusinessProfile).toHaveBeenCalledWith('proj-2'))
  })
})

describe('sanity — EMPTY editable profile fixture matches the backend defaults', () => {
  it('has no persisted document and no manual values', () => {
    expect(EMPTY_EDITABLE_PROFILE.exists).toBe(false)
    expect(EMPTY_EDITABLE_PROFILE.businessModel).toBeNull()
    expect(EMPTY_EDITABLE_PROFILE.services).toEqual([])
    expect(EMPTY_EDITABLE_PROFILE.brand).toEqual({
      primaryColor: null, secondaryColor: null, accentColor: null, fontHeading: null, fontBody: null,
      name: null, description: null, voice: null, personality: [], tagline: null, keyMessages: [], preferredWords: [], additionalInstructions: null,
      voiceNotes: null, whyChooseUs: null, aiNotes: null, logo: null,
    })
  })
})
