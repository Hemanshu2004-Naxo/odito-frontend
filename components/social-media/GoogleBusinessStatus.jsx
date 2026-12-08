import Link from 'next/link'
import { AlertTriangle, CircleCheck, CircleX, MapPin } from 'lucide-react'
import { googleConnectionLabel, formatDateTime, FRESHNESS_LABELS } from '@/lib/socialMedia/businessProfile'

const GBP_PAGE = '/app/google-visibility/business-profile'

/**
 * Three separate visual concepts, never mixed:
 *   sidebar active item  -> violet (not used for state here)
 *   platform identity    -> neutral map-pin tile for Google Business Profile (Facebook blue / Instagram gradient live on their own cards)
 *   connection state     -> green healthy / amber needs attention / red disconnected / grey not connected
 * So the whole card carries the state: a healthy connection is tinted green with a prominent status pill; a
 * connection that needs attention is amber, a disconnected one red, and one that was never made stays neutral.
 */
const STATES = {
  healthy: {
    card: 'border-good-border bg-good-surface/50', pill: 'border-good-border bg-good-surface text-good-ink', dot: 'bg-good ring-4 ring-good-border/70',
    panel: 'border-good-border bg-card', tile: 'border-good-border bg-card text-text-soft', Icon: CircleCheck,
  },
  attention: {
    card: 'border-fair-border bg-fair-surface/50', pill: 'border-fair-border bg-fair-surface text-fair-ink', dot: 'bg-fair ring-4 ring-fair-border/70',
    panel: 'border-fair-border bg-card', tile: 'border-fair-border bg-card text-text-soft', Icon: AlertTriangle,
  },
  error: {
    card: 'border-poor-border bg-poor-surface/50', pill: 'border-poor-border bg-poor-surface text-poor-ink', dot: 'bg-poor ring-4 ring-poor-border/70',
    panel: 'border-poor-border bg-card', tile: 'border-poor-border bg-card text-text-soft', Icon: CircleX,
  },
  neutral: {
    card: 'border-line bg-card', pill: 'border-line bg-surface-subtle text-text-soft', dot: 'bg-line-strong',
    panel: 'border-line bg-surface-subtle/60', tile: 'border-line bg-track text-text-faint', Icon: MapPin,
  },
}

/** healthy = connected, a location chosen, data synced for THAT location and not stale. Anything less is "needs attention". */
function stateFor({ status, usable, googleStatus, freshness }) {
  if (status === 'revoked') return 'error'
  if (status === 'expired') return 'attention'
  if (status === 'active') {
    const healthy = usable && googleStatus?.locationSelected && googleStatus?.hasSyncedData && googleStatus?.dataMatchesSelectedLocation !== false && freshness !== 'stale'
    return healthy ? 'healthy' : 'attention'
  }
  return 'neutral'
}

/**
 * Google Business Profile CONNECTION card — connection only: status, connected account, location, last sync and
 * health. It shows no business details (those live in Business Profile, with their source). Google Business Profile
 * is a business DATA SOURCE, not a publishing account, so it is deliberately not styled like the Facebook /
 * Instagram cards. Purely a view of the existing GBP integration: connecting, picking a location and syncing all
 * happen on the existing Google Business Profile page (no second OAuth flow here), and nothing on this card can
 * change Google. Every value comes from the real connection status; nothing is hardcoded.
 * `locationName` is the business name Google returned for the selected location, when there is one.
 */
export function GoogleBusinessStatus({ googleStatus, meta, locationName = null }) {
  const label = googleConnectionLabel(googleStatus)
  const status = googleStatus?.connectionStatus
  const usable = !!meta?.hasGoogleBusinessProfile
  const syncedAt = formatDateTime(meta?.lastGoogleSyncAt)
  const freshness = meta?.freshness?.status
  const state = stateFor({ status, usable, googleStatus, freshness })
  const tone = STATES[state]
  const StatusIcon = tone.Icon

  let cta = null
  if (status === 'expired') cta = 'Reconnect Google Business Profile'
  else if (!status || status === 'not_connected' || status === 'revoked') cta = 'Connect Google Business Profile'
  else if (!googleStatus.locationSelected) cta = 'Choose a business location'
  else if (googleStatus.dataMatchesSelectedLocation === false || freshness === 'stale' || !googleStatus.hasSyncedData) cta = 'Open Google Business Profile to sync'
  else cta = 'Manage Google Business Profile'
  const actionNeeded = state !== 'healthy' // anything but a healthy connection has a next step, so it gets the primary button

  const freshnessText = freshness && freshness !== 'unknown' ? FRESHNESS_LABELS[freshness] : null
  const showAccount = status === 'active' && googleStatus?.googleEmail
  const showPanel = usable || showAccount

  return (
    <div className={`rounded-card border p-5 ${tone.card}`} data-testid="gbp-status" data-state={state}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${tone.tile}`}><MapPin className="h-5 w-5" /></span>
          <h3 className="text-sm font-bold text-foreground">Google Business Profile</h3>
        </div>
        <span data-testid="gbp-connection-label" className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold ${tone.pill}`}>
          <span aria-hidden className={`h-2 w-2 rounded-full ${tone.dot}`} />
          {label}
        </span>
      </div>

      {showPanel ? (
        <div className={`mt-4 rounded-tile border p-3.5 ${tone.panel}`} data-testid="gbp-details">
          {usable && locationName && (
            <p data-testid="gbp-location" className="text-sm text-text-faint">
              <span className="text-xs font-semibold uppercase tracking-wide text-text-faint">Location</span>{' '}
              <span className="block text-base font-semibold text-foreground">{locationName}</span>
            </p>
          )}
          {showAccount && <p className="mt-0.5 text-sm text-text-faint">Connected as {googleStatus.googleEmail}</p>}
          {usable && (
            <p data-testid="gbp-sync" className={`flex flex-wrap items-center gap-x-1.5 text-sm text-text-faint ${locationName || showAccount ? 'mt-3' : ''}`}>
              <StatusIcon aria-hidden className={`h-4 w-4 shrink-0 ${state === 'healthy' ? 'text-good-ink' : state === 'attention' ? 'text-fair-ink' : 'text-poor-ink'}`} />
              <span>
                {syncedAt ? `Last synced ${syncedAt}` : 'Synced'}
                {freshnessText ? ' · ' : ''}
                {freshnessText && <span className={`font-semibold ${state === 'healthy' ? 'text-good-ink' : 'text-fair-ink'}`}>{freshnessText}</span>}
              </span>
            </p>
          )}
        </div>
      ) : (
        <p className="mt-4 text-sm text-text-faint">
          Connect Google Business Profile to give Odito your verified business details. Until then Odito uses what your project and website say.
        </p>
      )}

      <div className="mt-3 space-y-1 text-sm">
        {googleStatus?.dataMatchesSelectedLocation === false && (
          <p role="status" className="text-fair-ink">The synced data belongs to a previously selected location, so it isn&apos;t used until you sync again.</p>
        )}
        {status === 'expired' && usable && <p className="text-fair-ink">Showing the last synced data. Reconnect to refresh it.</p>}
        {status === 'expired' && !usable && <p className="text-fair-ink">The Google connection expired. Reconnect to keep your business details up to date.</p>}
        {status === 'revoked' && <p className="text-poor-ink">Google access was removed. Connect again to use your Google business details.</p>}
      </div>

      <div className="mt-4 flex justify-end">
        <Link
          href={GBP_PAGE}
          className={actionNeeded
            ? 'rounded-control bg-ink px-4 py-2.5 text-sm font-semibold text-white  transition-colors hover:bg-ink-hover '
            : 'rounded-control border border-line bg-card px-3.5 py-2 text-sm font-semibold text-text-soft  transition-colors hover:bg-surface-subtle'}
        >
          {cta}
        </Link>
      </div>
    </div>
  )
}

export default GoogleBusinessStatus
