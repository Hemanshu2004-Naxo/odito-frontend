import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import SearchConsoleSetupPanel from './search-console/SearchConsoleSetupPanel'
import AnalyticsSetupPanel from './analytics/AnalyticsSetupPanel'
import BusinessProfileSetupPanel from './business-profile/BusinessProfileSetupPanel'

// Nothing auto-selects any more: choosing starts the first sync, so it is the user's click. With exactly one option
// the pickers used to render nothing, which left the whole page blank.
describe('Google pickers with exactly one option', () => {
  test('Search Console: one property is shown as a choice', () => {
    const onSelectSite = vi.fn()
    render(<SearchConsoleSetupPanel sites={[{ siteUrl: 'sc-domain:naxonify.com', permissionLevel: 'siteOwner' }]} onSelectSite={onSelectSite} />)
    expect(screen.getByText('Use this Search Console property')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /sc-domain:naxonify\.com/ }))
    expect(onSelectSite).toHaveBeenCalledWith('sc-domain:naxonify.com')
  })

  test('Search Console: several properties keep the plain picker title', () => {
    render(<SearchConsoleSetupPanel sites={[{ siteUrl: 'https://a.test/' }, { siteUrl: 'https://b.test/' }]} onSelectSite={() => {}} />)
    expect(screen.getByText('Select a Search Console property')).toBeTruthy()
  })

  test('Analytics: one property is shown as a choice', () => {
    const onSelectProperty = vi.fn()
    render(<AnalyticsSetupPanel properties={[{ propertyId: '123', displayName: 'naxonify.com - GA4' }]} onSelectProperty={onSelectProperty} />)
    expect(screen.getByText('Use this Google Analytics property')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /naxonify\.com - GA4/ }))
    expect(onSelectProperty).toHaveBeenCalledWith('123')
  })

  test('Business Profile: one location is shown as a choice', () => {
    const onSelectLocation = vi.fn()
    render(
      <BusinessProfileSetupPanel
        accounts={[{ accountId: 'a1', accountName: 'Naxonify' }]}
        selectedAccountId="a1"
        locations={[{ locationId: 'l1', locationName: 'Naxonify Nashik' }]}
        onSelectLocation={onSelectLocation}
        onSelectAccount={() => {}}
      />,
    )
    expect(screen.getByText('Use this Business Profile location')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Naxonify Nashik/ }))
    expect(onSelectLocation).toHaveBeenCalledWith('l1')
  })
})

describe('Business Profile picker: Google refusals are named', () => {
  test('API switched off in the Cloud project', () => {
    const err = Object.assign(new Error('x'), { code: 'GBP_API_NOT_ENABLED' })
    render(<BusinessProfileSetupPanel error={err} onRetry={() => {}} />)
    expect(screen.getByRole('alert').textContent).toMatch(/not switched on for Odito yet/)
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })
  test('unknown error keeps the generic line', () => {
    render(<BusinessProfileSetupPanel error={new Error('boom')} onRetry={() => {}} />)
    expect(screen.getByText("Couldn't load your Google Business Profile accounts.")).toBeTruthy()
  })
})
