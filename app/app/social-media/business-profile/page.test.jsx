import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { screen, within, fireEvent, waitFor } from '@testing-library/react'
import { renderWithClient, businessProfileData, fact, productList, productData, apiError } from '@/test-utils/socialMediaAI'
import { withPageHeader } from '@/test-utils/pageHeader'

const api = vi.hoisted(() => ({
  getSocialBusinessProfile: vi.fn(), updateSocialBusinessProfile: vi.fn(), listSocialProducts: vi.fn(), getSocialProduct: vi.fn(),
}))
vi.mock('@/lib/apiService', () => ({ default: api }))

let project = { _id: 'proj-1', project_name: 'Acme' }
vi.mock('@/contexts/ProjectContext', () => ({
  useProject: () => ({ activeProject: project, activeProjectId: project ? project._id : null, projects: project ? [project] : [], setActiveProject: vi.fn() }),
}))
vi.mock('next/link', async () => (await import('@/test-utils/socialMediaAI')).nextLinkMock())

import BusinessProfilePage from './page'

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset())
  project = { _id: 'proj-1', project_name: 'Acme' }
  api.listSocialProducts.mockResolvedValue(productList([]))
})

const withModel = (model, extra = {}) => businessProfileData({
  google: true,
  editable: { exists: true, businessModel: model, ...(extra.editable || {}) },
  business: { businessModel: model ? fact(model, 'social_override') : fact(null, 'unavailable'), ...(extra.business || {}) },
  ...Object.fromEntries(Object.entries(extra).filter(([k]) => !['editable', 'business'].includes(k))),
})
const load = (model, extra) => api.getSocialBusinessProfile.mockResolvedValue(withModel(model, extra))
const render = async () => { const r = renderWithClient(<BusinessProfilePage />); await screen.findByTestId('business-profile-page'); return r }
const open = (title) => fireEvent.click(screen.getByRole('button', { name: title }))
const badge = (labelFor) => within(screen.getByText((_, el) => el?.tagName === 'LABEL' && el.htmlFor === labelFor).parentElement).queryByTestId('source-badge')
const save = () => fireEvent.click(screen.getByTestId('profile-save'))
const sentBody = () => api.updateSocialBusinessProfile.mock.calls.at(-1)[1]
const overridden = (value, underlying) => ({ value, source: 'social_override', lastUpdated: null, ...(underlying ? { underlying } : {}) })

describe('Business Profile — layout', () => {
  it('four sections in order, Essentials and What you offer open, the other two collapsed; no duplicate headings', async () => {
    load('service')
    renderWithClient(withPageHeader(<BusinessProfilePage />))
    expect(screen.getByRole('heading', { level: 1, name: 'Business Profile' })).toBeInTheDocument()
    await screen.findByTestId('business-profile-page')
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.querySelector('button').textContent))
      .toEqual(['Essentials', 'What you offer', 'Contact and location', 'How Social AI sees your business'])
    expect(screen.getByRole('button', { name: 'Essentials' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'What you offer' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Contact and location' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'How Social AI sees your business' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('Phone')).not.toBeInTheDocument()
    expect(screen.queryByTestId('resolved-facts')).not.toBeInTheDocument()
    expect(screen.queryByText('What type of business do you run?')).not.toBeInTheDocument() // the type is a field here, not a card with its own heading
  })

  it('the removed inputs are gone: no secondary categories, no separate address / city / state / country / postal code', async () => {
    load('service')
    await render()
    open('Contact and location')
    for (const label of ['Secondary categories', 'Address', 'City', 'State / region', 'Country', 'Postal code', 'Goals', 'Content pillars']) {
      expect(screen.queryByLabelText(label), label).not.toBeInTheDocument()
    }
    for (const label of ['Phone', 'Website', 'Location', 'Service area']) expect(screen.getByLabelText(label)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Settings › Brand kit' })).toHaveAttribute('href', '/app/social-media/settings?tab=brand-kit')
  })

  it('jump links open the collapsed section they point to', async () => {
    load('service')
    await render()
    const nav = screen.getByRole('navigation', { name: 'Business Profile sections' })
    expect(nav.className).toMatch(/flex-wrap/)
    fireEvent.click(within(nav).getByRole('link', { name: 'Contact and location' }))
    expect(screen.getByRole('button', { name: 'Contact and location' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('Phone')).toBeInTheDocument()
    fireEvent.click(within(nav).getByRole('link', { name: 'How Social AI sees your business' }))
    expect(screen.getByTestId('resolved-facts')).toBeInTheDocument()
  })

  it('completion: "N of 6 essentials done" counts type, name, description, audience, tone and one offering', async () => {
    load('service')
    const { unmount } = await render()
    // type + name + description (Google) are there; audience, tone and a first service are not
    expect(screen.getByTestId('essentials-status')).toHaveTextContent('3 of 6 essentials done')
    expect(screen.getByTestId('essentials-status')).toHaveTextContent('Add your audience, tone and first service to improve your posts.')
    unmount()
    load('service', { editable: { audience: { primary: 'Young families', secondary: [] }, toneOfVoice: { primary: 'Friendly', secondary: [] } }, services: [{ id: 's1', name: 'Cleaning', status: 'active' }] })
    await render()
    expect(screen.getByTestId('essentials-status')).toHaveTextContent('6 of 6 essentials done')
  })
})

describe('Business Profile — prefilled values are not overrides', () => {
  it('a NEW project shows the resolved values in the inputs, each with its source tag, and nothing to save', async () => {
    load(null)
    await render()
    expect(screen.getByLabelText(/Business name/)).toHaveValue('Acme Dental')
    expect(screen.getByLabelText(/Description/)).toHaveValue('Family dentistry in Pune.')
    expect(screen.getByLabelText(/Category/)).toHaveValue('Dentist')
    expect(badge('bp-businessName')).toHaveAttribute('data-source', 'google_business_profile')
    expect(badge('bp-businessName')).toHaveTextContent('Google')
    expect(screen.getByTestId('profile-save')).toBeDisabled()
    open('Contact and location')
    expect(screen.getByLabelText('Location')).toHaveValue('1 Main Street')
    expect(screen.getByTestId('profile-save')).toBeDisabled()
  })

  it('changing ONE field sends ONE override — untouched prefilled fields are not sent', async () => {
    load('service')
    api.updateSocialBusinessProfile.mockResolvedValue(withModel('service', { business: { name: overridden('Acme Smiles', { value: 'Acme Dental', source: 'google_business_profile' }) } }))
    await render()
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: 'Acme Smiles' } })
    expect(badge('bp-businessName')).toHaveTextContent('Edited by you')
    save()
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalledTimes(1))
    expect(sentBody()).toEqual({ overrides: { businessName: 'Acme Smiles' } })
    expect(await screen.findByTestId('profile-saved')).toHaveTextContent('Changes saved.')
  })

  it('typing a value and then typing the original back sends nothing', async () => {
    load('service')
    await render()
    const input = screen.getByLabelText(/Business name/)
    fireEvent.change(input, { target: { value: 'X' } })
    expect(screen.getByTestId('profile-save')).toBeEnabled()
    fireEvent.change(input, { target: { value: 'Acme Dental' } })
    expect(screen.getByTestId('profile-save')).toBeDisabled()
  })

  it('existing overrides load in the inputs as "Edited by you", and Reset to original sends null and shows the source value', async () => {
    load('service', { business: { category: overridden('Cosmetic dentist', { value: 'Dentist', source: 'google_business_profile' }) } })
    api.updateSocialBusinessProfile.mockResolvedValue(withModel('service'))
    await render()
    const input = screen.getByLabelText(/Category/)
    expect(input).toHaveValue('Cosmetic dentist')
    expect(badge('bp-category')).toHaveTextContent('Edited by you')
    fireEvent.click(screen.getByTestId('bp-category-reset'))
    expect(input).toHaveValue('Dentist')
    expect(badge('bp-category')).toHaveAttribute('data-source', 'google_business_profile')
    save()
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sentBody()).toEqual({ overrides: { category: null } })
  })

  it('clearing an overridden input clears the override (null) and the source value comes back on blur', async () => {
    load('service', { business: { category: overridden('Cosmetic dentist', { value: 'Dentist', source: 'google_business_profile' }) } })
    await render()
    const input = screen.getByLabelText(/Category/)
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.blur(input)
    expect(input).toHaveValue('Dentist')
    save()
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sentBody()).toEqual({ overrides: { category: null } })
  })

  it('a REQUIRED field with no source value cannot be cleared: the error is shown beside it and nothing is sent', async () => {
    // a description only the user ever gave: there is nothing to fall back to
    load('service', { business: { description: overridden('Our own words') } })
    await render()
    const input = screen.getByLabelText(/Description/)
    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.blur(input)
    expect(screen.getByText('Description is required.')).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    save()
    expect(api.updateSocialBusinessProfile).not.toHaveBeenCalled()
  })

  it('partial save: a valid field is saved even while another one has an error, and the invalid one keeps what was typed', async () => {
    load('service', { business: { description: overridden('Our own words') } })
    api.updateSocialBusinessProfile.mockResolvedValue(withModel('service', { business: { description: overridden('Our own words'), name: overridden('New name', { value: 'Acme Dental', source: 'google_business_profile' }) } }))
    await render()
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: 'New name' } })
    fireEvent.change(screen.getByLabelText(/Description/), { target: { value: '' } })
    save()
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalledTimes(1))
    expect(sentBody()).toEqual({ overrides: { businessName: 'New name' } })
    expect(screen.getByText('Description is required.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Description/)).toHaveValue('')
  })

  it('a failed save says so and never loses what was typed', async () => {
    load('service')
    api.updateSocialBusinessProfile.mockRejectedValue(apiError('Server unavailable', { status: 503 }))
    await render()
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: 'Acme Smiles' } })
    save()
    expect(await screen.findByTestId('profile-save-error')).toHaveTextContent('Server unavailable')
    expect(screen.getByLabelText(/Business name/)).toHaveValue('Acme Smiles')
    expect(screen.getByTestId('profile-save')).toBeEnabled()
  })

  it('the location field writes the one location override; the old address parts are never sent', async () => {
    load('service')
    await render()
    open('Contact and location')
    fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Baner, Pune' } })
    fireEvent.change(screen.getByLabelText('Service area'), { target: { value: 'Pune, Mumbai' } })
    save()
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sentBody()).toEqual({ overrides: { location: 'Baner, Pune', serviceArea: ['Pune', 'Mumbai'] } })
  })
})

describe('Business Profile — audience and tone', () => {
  it('read and write the stored audience.primary / toneOfVoice.primary (no second copy)', async () => {
    load('service', { editable: { audience: { primary: 'Young families', secondary: ['Retirees'] }, toneOfVoice: { primary: 'warm and calm', secondary: [] } } })
    api.updateSocialBusinessProfile.mockResolvedValue(withModel('service'))
    await render()
    expect(screen.getByLabelText(/Who are your customers\?/)).toHaveValue('Young families')
    expect(screen.getByLabelText(/Tone of voice/)).toHaveValue('custom') // a stored value that is not one of the options is Custom
    expect(screen.getByLabelText('Custom tone of voice')).toHaveValue('warm and calm')
    fireEvent.change(screen.getByLabelText(/Who are your customers\?/), { target: { value: 'Busy parents in Pune' } })
    fireEvent.change(screen.getByLabelText(/Tone of voice/), { target: { value: 'Friendly' } })
    save()
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sentBody()).toEqual({ audience: { primary: 'Busy parents in Pune' }, toneOfVoice: { primary: 'Friendly' } })
  })

  it('shows the example hint and says on blur when the audience is empty', async () => {
    load('service')
    await render()
    const audience = screen.getByLabelText(/Who are your customers\?/)
    expect(screen.getByText(/Small business owners in Nashik who need more leads/)).toBeInTheDocument()
    fireEvent.blur(audience)
    expect(screen.getByText('Add who your customers are.')).toBeInTheDocument()
  })
})

describe('Business Profile — what you offer', () => {
  it('SERVICE business: Services, not the Product Catalog (and no product request)', async () => {
    load('service')
    await render()
    expect(screen.getByTestId('services')).toBeInTheDocument()
    expect(screen.queryByTestId('product-catalog')).not.toBeInTheDocument()
    expect(api.listSocialProducts).not.toHaveBeenCalled()
  })

  it('PRODUCT business: the Product Catalog, products load once', async () => {
    load('product')
    api.listSocialProducts.mockResolvedValue(productList([productData()]))
    await render()
    expect(await screen.findByText('Premium Face Serum')).toBeInTheDocument()
    expect(screen.queryByTestId('services')).not.toBeInTheDocument()
    expect(api.listSocialProducts).toHaveBeenCalledTimes(1)
  })

  it('NO business type: one short line asks for it, neither catalog is shown', async () => {
    load(null)
    await render()
    expect(screen.getByTestId('catalog-choose-model')).toHaveTextContent('Choose your business type above to add your services or products.')
    expect(screen.queryByTestId('services')).not.toBeInTheDocument()
    expect(screen.queryByTestId('product-catalog')).not.toBeInTheDocument()
  })

  it('switching type sends ONLY the business type — saved services and products are never touched', async () => {
    load('service', { editable: { services: [{ id: 's1', name: 'Cleaning', description: '', category: null, benefits: [], status: 'active' }] }, services: [{ id: 's1', name: 'Cleaning', status: 'active' }] })
    api.updateSocialBusinessProfile.mockResolvedValue(withModel('product', { editable: { services: [{ id: 's1', name: 'Cleaning', description: '', category: null, benefits: [], status: 'active' }] } }))
    await render()
    fireEvent.click(within(screen.getByTestId('business-model-product')).getByRole('radio'))
    await waitFor(() => expect(api.updateSocialBusinessProfile).toHaveBeenCalled())
    expect(sentBody()).toEqual({ businessModel: 'product' })
  })
})

describe('Business Profile — How Social AI sees your business', () => {
  it('lists only values Social AI has, each with its source — no "Not available" / "Not set" / "None added" rows', async () => {
    api.getSocialBusinessProfile.mockResolvedValue(withModel('service', {
      services: [{ id: 's1', name: 'Teeth Whitening', status: 'active' }],
      editable: { audience: { primary: 'Young families', secondary: [] } },
    }))
    await render()
    open('How Social AI sees your business')
    const view = screen.getByTestId('resolved-facts')
    expect(view.querySelectorAll('input, textarea, select')).toHaveLength(0)
    expect(within(view).getByTestId('fact-name-value')).toHaveTextContent('Acme Dental')
    expect(within(within(view).getByTestId('fact-name')).getByTestId('source-badge')).toHaveAttribute('data-source', 'google_business_profile')
    expect(within(view).getByTestId('fact-services-value')).toHaveTextContent('1 active: Teeth Whitening')
    expect(within(view).getByTestId('fact-audience-value')).toHaveTextContent('Young families')
    expect(within(view).getByTestId('fact-location-value')).toHaveTextContent('1 Main Street')
    for (const absent of ['fact-tone', 'fact-goals', 'fact-tagline', 'fact-secondary', 'fact-products']) expect(within(view).queryByTestId(absent), absent).not.toBeInTheDocument()
    expect(view.textContent).not.toMatch(/Not available|Not set|None added/)
    expect(within(view).getByTestId('resolved-missing')).toHaveTextContent('Add your tone to improve your posts.')
    expect(within(screen.getByTestId('data-sources')).getByRole('link', { name: 'Connect Accounts' })).toHaveAttribute('href', '/app/social-media/connect-accounts')
  })

  it('a product business sees its products, not services', async () => {
    api.getSocialBusinessProfile.mockResolvedValue(withModel('product', { products: [productData(), productData({ id: 'p2', name: 'Night Cream' })] }))
    api.listSocialProducts.mockResolvedValue(productList([productData()]))
    await render()
    open('How Social AI sees your business')
    expect(screen.getByTestId('fact-products-value')).toHaveTextContent('2 active: Premium Face Serum, Night Cream')
    expect(screen.queryByTestId('fact-services')).not.toBeInTheDocument()
  })
})

describe('Business Profile — states', () => {
  it('ONE profile request serves the page, scoped to the active project', async () => {
    load('service')
    await render()
    await new Promise((r) => setTimeout(r, 50))
    expect(api.getSocialBusinessProfile).toHaveBeenCalledTimes(1)
    expect(api.getSocialBusinessProfile).toHaveBeenCalledWith('proj-1')
  })

  it('LOADING shows skeletons; ERROR offers a retry with no sample data; NO PROJECT requests nothing', async () => {
    api.getSocialBusinessProfile.mockReturnValue(new Promise(() => {}))
    const first = renderWithClient(<BusinessProfilePage />)
    expect(screen.getByTestId('profile-loading')).toBeInTheDocument()
    first.unmount()

    api.getSocialBusinessProfile.mockReset()
    api.getSocialBusinessProfile.mockRejectedValueOnce(apiError('Failed to load the business profile', { status: 500 }))
    const second = renderWithClient(<BusinessProfilePage />)
    expect(await screen.findByTestId('profile-error')).toHaveTextContent('Failed to load the business profile')
    second.unmount()

    api.getSocialBusinessProfile.mockReset()
    project = null
    renderWithClient(<BusinessProfilePage />)
    expect(screen.getByTestId('profile-no-project')).toBeInTheDocument()
    expect(api.getSocialBusinessProfile).not.toHaveBeenCalled()
  })

  it('unsaved changes: leaving through an in-app link asks first', async () => {
    load('service')
    await render()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: 'Changed' } })
    const link = screen.getByRole('link', { name: 'Settings › Brand kit' })
    const notPrevented = fireEvent.click(link)
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(notPrevented).toBe(false)
    confirm.mockRestore()
  })
})
