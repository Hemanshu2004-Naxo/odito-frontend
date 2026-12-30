"use client"

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Download, ExternalLink, Loader2, RefreshCw, Repeat } from 'lucide-react'
import { usePageHeader } from '@/components/layout/page-header-context'
import { Button } from '@/components/ui/button'
import { formatRelativeTime as formatSyncTime } from '@/lib/formatRelativeTime'

/**
 * Search Console's header (design reference "Google data — Search Console"), rendered by the shell: "Dashboard / SEO / Google data", the title,
 * the property and when it was last synced on the right, and the actions: Refresh data, Change property, Open in Search Console and Export CSV
 * (the rows of the table that is showing, built in the browser). Renders nothing itself.
 *
 * Two modes, driven by `siteUrl`: before a property is chosen only the connection status is shown; afterwards the property, sync time and actions.
 * The click handlers go through a ref so a new function from the page on every render does not rebuild the header (that would loop).
 */
export default function SearchConsoleHeader({
  connected,
  siteUrl,
  lastSyncedAt,
  syncing,
  rangeLabel,
  exportDisabled = true,
  onSync,
  onChangeSite,
  onExport,
}) {
  const hasSelection = !!siteUrl
  const consoleUrl = siteUrl
    ? `https://search.google.com/search-console?resource_id=${encodeURIComponent(siteUrl)}`
    : null

  const handlers = useRef({ onSync, onChangeSite, onExport })
  useEffect(() => { handlers.current = { onSync, onChangeSite, onExport } })
  const sync = useCallback(() => handlers.current.onSync?.(), [])
  const change = useCallback(() => handlers.current.onChangeSite?.(), [])
  const exportRows = useCallback(() => handlers.current.onExport?.(), [])
  const canChange = Boolean(onChangeSite)
  const canExport = Boolean(onExport)

  const header = useMemo(() => ({
    title: 'Search Console',
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'SEO' }, { label: 'Google data', href: '/app/google-visibility/search-console' }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="sc-meta">
        {hasSelection ? (
          <>
            <span className="block"><strong className="text-foreground" data-testid="sc-property">{siteUrl}</strong>{connected ? ' · connected' : ''}</span>
            <span className="block">
              {rangeLabel}
              {lastSyncedAt ? <span data-testid="sc-synced">{rangeLabel ? ' · ' : ''}synced {formatSyncTime(lastSyncedAt)}</span> : null}
            </span>
          </>
        ) : (
          <span className="block">{connected ? 'Connected' : 'Monitor your website’s search performance on Google'}</span>
        )}
      </span>
    ),
    actions: hasSelection ? (
      <>
        <Button type="button" variant="outline" onClick={sync} disabled={syncing} data-testid="sc-refresh">
          {syncing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
          {syncing ? 'Refreshing…' : 'Refresh data'}
        </Button>
        {canChange ? (
          <Button type="button" variant="outline" onClick={change} data-testid="sc-change-property">
            <Repeat className="size-4" aria-hidden /> Change property
          </Button>
        ) : null}
        <Button type="button" variant="outline" asChild>
          <a href={consoleUrl} target="_blank" rel="noreferrer">
            <ExternalLink className="size-4" aria-hidden /> Open in Search Console
          </a>
        </Button>
        {canExport ? (
          <Button type="button" variant="outline" onClick={exportRows} disabled={exportDisabled} data-testid="sc-export">
            <Download className="size-4" aria-hidden /> Export CSV
          </Button>
        ) : null}
      </>
    ) : null,
  }), [connected, siteUrl, lastSyncedAt, syncing, rangeLabel, exportDisabled, hasSelection, consoleUrl, canChange, canExport, sync, change, exportRows])

  usePageHeader(header)
  return null
}
