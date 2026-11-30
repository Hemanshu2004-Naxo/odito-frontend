"use client"

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Download, ExternalLink, Loader2, RefreshCw, Repeat } from 'lucide-react'
import { usePageHeader } from '@/components/layout/page-header-context'
import { Button } from '@/components/ui/button'
import { formatRelativeTime as formatSyncTime } from '@/lib/formatRelativeTime'

/**
 * Analytics' header (design reference "Google data — Analytics"), rendered by the shell: "Dashboard / SEO / Google data", the title, the GA4
 * property and the date range on the right, and the actions: Refresh data, Change property, Open in Google Analytics and Export CSV (the
 * channel, device and landing-page tables, built in the browser from the data on screen). Renders nothing itself.
 *
 * Before a property is chosen only the connection is shown. Click handlers go through a ref so a new function from the page on every render
 * does not rebuild the header (that would loop).
 */
export default function AnalyticsHeader({
  connected,
  selected = false,
  propertyName,
  lastSyncedAt,
  syncing = false,
  rangeLabel,
  exportDisabled = true,
  onSync,
  gaPropertyUrl,
  onChangeProperty,
  onExport,
}) {
  // A property is chosen when the connection says so, even if its name has not loaded: the buttons must not depend on the name.
  const hasProperty = selected || !!propertyName

  const handlers = useRef({ onSync, onChangeProperty, onExport })
  useEffect(() => { handlers.current = { onSync, onChangeProperty, onExport } })
  const sync = useCallback(() => handlers.current.onSync?.(), [])
  const change = useCallback(() => handlers.current.onChangeProperty?.(), [])
  const exportRows = useCallback(() => handlers.current.onExport?.(), [])
  const canChange = Boolean(onChangeProperty)
  const canExport = Boolean(onExport)

  const header = useMemo(() => ({
    title: 'Analytics',
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'SEO' }, { label: 'Google data', href: '/app/google-visibility/search-console' }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="an-meta">
        {hasProperty ? (
          <>
            <span className="block">Google Analytics 4{propertyName ? <> · <strong className="text-foreground" data-testid="an-property">{propertyName}</strong></> : null}</span>
            <span className="block">
              {rangeLabel}
              {lastSyncedAt ? <span data-testid="an-synced">{rangeLabel ? ' · ' : ''}synced {formatSyncTime(lastSyncedAt)}</span> : null}
            </span>
          </>
        ) : (
          <span className="block">{connected ? 'Connected' : 'Monitor website traffic and behaviour from Google Analytics'}</span>
        )}
      </span>
    ),
    actions: hasProperty ? (
      <>
        <Button type="button" variant="outline" onClick={sync} disabled={syncing} data-testid="an-refresh">
          {syncing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
          {syncing ? 'Refreshing…' : 'Refresh data'}
        </Button>
        {canChange ? (
          <Button type="button" variant="outline" onClick={change} data-testid="an-change-property">
            <Repeat className="size-4" aria-hidden /> Change property
          </Button>
        ) : null}
        <Button type="button" variant="outline" asChild>
          <a href={gaPropertyUrl || 'https://analytics.google.com/'} target="_blank" rel="noreferrer"><ExternalLink className="size-4" aria-hidden /> Open in Google Analytics</a>
        </Button>
        {canExport ? (
          <Button type="button" variant="outline" onClick={exportRows} disabled={exportDisabled} data-testid="an-export">
            <Download className="size-4" aria-hidden /> Export CSV
          </Button>
        ) : null}
      </>
    ) : null,
  }), [connected, hasProperty, propertyName, lastSyncedAt, syncing, rangeLabel, exportDisabled, gaPropertyUrl, canChange, canExport, sync, change, exportRows])

  usePageHeader(header)
  return null
}
