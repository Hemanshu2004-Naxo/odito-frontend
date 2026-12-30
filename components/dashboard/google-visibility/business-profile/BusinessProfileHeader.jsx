"use client"

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Download, ExternalLink, Loader2, RefreshCw, Repeat } from 'lucide-react'
import { usePageHeader } from '@/components/layout/page-header-context'
import { Button } from '@/components/ui/button'
import { formatRelativeTime as formatSyncTime } from '@/lib/formatRelativeTime'

/**
 * Business Profile's header (design reference "Google data — Business Profile"), rendered by the shell: "Dashboard / SEO / Google data", the
 * title, the business ("Krishna Eye Centre · Eye care clinic · address") with the connection underneath, and the actions: Refresh data,
 * Change location, Open on Google and Export CSV (the monthly table, built in the browser). Renders nothing itself.
 *
 * Before a location is chosen only the connection is shown. Click handlers go through a ref so a new function from the page on every render
 * does not rebuild the header (that would loop). `title` is "Business Profile" on the overview; the Reviews and Posts pages pass their own.
 */
export default function BusinessProfileHeader({
  connected,
  businessName,
  category,
  currentLocation,
  lastSyncedAt,
  syncing,
  onSync,
  mapsUrl,
  onChangeLocation,
  onExport,
  exportDisabled = true,
  title = 'Business Profile',
}) {
  const hasSelection = !!businessName

  const handlers = useRef({ onSync, onChangeLocation, onExport })
  useEffect(() => { handlers.current = { onSync, onChangeLocation, onExport } })
  const sync = useCallback(() => handlers.current.onSync?.(), [])
  const change = useCallback(() => handlers.current.onChangeLocation?.(), [])
  const exportRows = useCallback(() => handlers.current.onExport?.(), [])
  const canChange = Boolean(onChangeLocation)
  const canExport = Boolean(onExport)

  const header = useMemo(() => ({
    title,
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'SEO' }, { label: 'Google data', href: '/app/google-visibility/search-console' }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="bp-meta">
        {hasSelection ? (
          <>
            <span className="block">
              <strong className="text-foreground" data-testid="bp-business">{businessName}</strong>
              {category ? ` · ${category}` : ''}
              {currentLocation ? ` · ${currentLocation}` : ''}
            </span>
            <span className="block">
              Google Business Profile{connected ? ' · connected' : ''}
              {lastSyncedAt ? <span data-testid="bp-synced"> · synced {formatSyncTime(lastSyncedAt)}</span> : null}
            </span>
          </>
        ) : (
          <span className="block">{connected ? 'Connected' : 'Monitor your local visibility and customer engagement on Google'}</span>
        )}
      </span>
    ),
    actions: hasSelection ? (
      <>
        <Button type="button" variant="outline" onClick={sync} disabled={syncing} data-testid="bp-refresh">
          {syncing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
          {syncing ? 'Refreshing…' : 'Refresh data'}
        </Button>
        {canChange ? (
          <Button type="button" variant="outline" onClick={change} data-testid="bp-change-location">
            <Repeat className="size-4" aria-hidden /> Change location
          </Button>
        ) : null}
        {mapsUrl ? (
          <Button type="button" variant="outline" asChild>
            <a href={mapsUrl} target="_blank" rel="noreferrer"><ExternalLink className="size-4" aria-hidden /> Open on Google</a>
          </Button>
        ) : null}
        {canExport ? (
          <Button type="button" variant="outline" onClick={exportRows} disabled={exportDisabled} data-testid="bp-export">
            <Download className="size-4" aria-hidden /> Export CSV
          </Button>
        ) : null}
      </>
    ) : null,
  }), [title, connected, hasSelection, businessName, category, currentLocation, lastSyncedAt, syncing, mapsUrl, exportDisabled, canChange, canExport, sync, change, exportRows])

  usePageHeader(header)
  return null
}
