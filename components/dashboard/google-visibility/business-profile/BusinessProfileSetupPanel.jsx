"use client"

import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Loader2, Building2, AlertCircle } from 'lucide-react'

/**
 * Purely presentational - all data-fetching/auto-select orchestration lives
 * in page.jsx (single source of truth so the header's "Sync Now" button can
 * drive the same accounts/locations queries). Rendered only while the
 * project is connected to Google but doesn't have a location selected yet;
 * the common case (exactly one account, one location) never renders
 * anything visible here - it resolves automatically before this component
 * would need to show a picker.
 */
/**
 * What to tell the owner when Google refuses the accounts/locations list. `error` is the thrown request error (its
 * `.code` comes from the backend's gbpDiscoveryErrorResponse); `true` or an unknown code gets the generic line.
 */
export function businessProfileErrorText(error) {
  switch (error?.code) {
    case 'GBP_API_NOT_ENABLED':
      return {
        title: 'Google Business Profile is not switched on for Odito yet',
        detail: "Google refused the request because the Business Profile APIs are turned off in Odito's Google Cloud project. Odito's team has to turn them on; then try again.",
      }
    case 'GBP_RECONNECT_REQUIRED':
      return { title: 'Reconnect your Google account', detail: 'Google no longer accepts the saved sign-in. Connect Business Profile again from Google Visibility.' }
    case 'GBP_SCOPE_MISSING':
      return { title: 'Business Profile access was not granted', detail: 'Connect again and tick the Business Profile permission on the Google screen.' }
    case 'GBP_PERMISSION_DENIED':
      return { title: "Google didn't allow access to Business Profile", detail: 'Check that this Google account manages the business on Google, then try again.' }
    case 'GBP_RATE_LIMITED':
      return { title: 'Google is limiting requests right now', detail: 'Wait a minute, then try again.' }
    default:
      return { title: "Couldn't load your Google Business Profile accounts.", detail: null }
  }
}

export default function BusinessProfileSetupPanel({
  loading,
  error,
  onRetry,
  accounts,
  selectedAccountId,
  onSelectAccount,
  locations,
  onSelectLocation,
  selecting,
  currentLocationId,
}) {
  if (loading) {
    return (
      <Card className="p-10 flex flex-col items-center text-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Setting up your Business Profile…</p>
      </Card>
    )
  }

  if (error) {
    const text = businessProfileErrorText(error)
    return (
      <Card className="p-10 flex flex-col items-center text-center gap-3" role="alert">
        <AlertCircle className="h-6 w-6 text-red-500" />
        <p className="text-sm font-medium">{text.title}</p>
        {text.detail ? <p className="text-xs text-muted-foreground max-w-md">{text.detail}</p> : null}
        <Button size="sm" variant="outline" onClick={onRetry}>Try again</Button>
      </Card>
    )
  }

  if (!accounts?.length) {
    return (
      <Card className="p-10 flex flex-col items-center text-center gap-3">
        <Building2 className="h-6 w-6 text-muted-foreground" />
        <p className="text-sm font-medium">No Google Business Profile accounts found</p>
        <p className="text-xs text-muted-foreground max-w-sm">
          The connected Google account doesn't manage any Business Profile listings.
        </p>
      </Card>
    )
  }

  // Multiple accounts, none chosen yet.
  if (accounts.length > 1 && !selectedAccountId) {
    return (
      <Card className="p-6">
        <h3 className="text-sm font-semibold">Choose a Google Business account</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Your Google account manages more than one Business Profile account.
        </p>
        <div className="mt-4 space-y-2">
          {accounts.map((a) => (
            <button
              key={a.accountId}
              type="button"
              onClick={() => onSelectAccount(a.accountId)}
              className="w-full text-left px-4 py-3 rounded-lg border hover:border-primary hover:bg-muted/50 transition-colors text-sm font-medium"
            >
              {a.accountName}
            </button>
          ))}
        </div>
      </Card>
    )
  }

  if (selectedAccountId && locations?.length === 0) {
    return (
      <Card className="p-10 flex flex-col items-center text-center gap-3">
        <Building2 className="h-6 w-6 text-muted-foreground" />
        <p className="text-sm font-medium">No locations found</p>
        <p className="text-xs text-muted-foreground max-w-sm">This Business Profile account has no locations to show.</p>
      </Card>
    )
  }

  // Change-location flow only (currentLocationId is passed): the already
  // connected location is the only one available, so there is nothing to
  // switch to. Onboarding never passes currentLocationId and keeps its
  // auto-select behaviour below.
  const hasOtherLocation = !!locations?.some((loc) => loc.locationId !== currentLocationId)
  if (currentLocationId && locations?.length > 0 && !hasOtherLocation) {
    return (
      <Card className="p-10 flex flex-col items-center text-center gap-3">
        <Building2 className="h-6 w-6 text-muted-foreground" />
        <p className="text-sm font-medium">No other locations found</p>
        <p className="text-xs text-muted-foreground max-w-sm">
          Your Google account only has this one Business Profile location, so there is nothing else to switch to.
          If you add or get access to another location on Google, it will appear here.
        </p>
      </Card>
    )
  }

  // One or more locations, none chosen yet. Choosing is the user's click (it starts the first sync); nothing
  // auto-selects a location, so a single location is a one-item choice (it used to render nothing: a blank page).
  if (locations?.length > 0) {
    const single = locations.length === 1 && !currentLocationId
    return (
      <Card className="p-6">
        <h3 className="text-sm font-semibold">{single ? 'Use this Business Profile location' : 'Select a Business Profile location'}</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {single ? 'This is the location on the connected Google account. Choose it to load its data.' : 'Choose which location to show on this page.'}
        </p>
        <div className="mt-4 space-y-2">
          {locations.map((loc) => {
            const isCurrent = !!currentLocationId && loc.locationId === currentLocationId
            return (
              <button
                key={loc.locationId}
                type="button"
                onClick={() => onSelectLocation(loc.locationId)}
                disabled={selecting || isCurrent}
                className="w-full text-left px-4 py-3 rounded-lg border hover:border-primary hover:bg-muted/50 transition-colors disabled:opacity-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">{loc.locationName}</p>
                  {isCurrent && <span className="text-xs text-muted-foreground">Current</span>}
                </div>
                {loc.address && <p className="text-xs text-muted-foreground mt-0.5">{loc.address}</p>}
              </button>
            )
          })}
        </div>
      </Card>
    )
  }

  // Exactly one account/location during onboarding - auto-selection is in
  // flight, covered by the `loading`/`selecting` states above.
  return null
}
