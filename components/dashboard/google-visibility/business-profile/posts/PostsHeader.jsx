"use client"

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Loader2, Plus, RefreshCw } from 'lucide-react'
import { usePageHeader } from '@/components/layout/page-header-context'
import { Button } from '@/components/ui/button'
import { formatRelativeTime } from '@/lib/formatRelativeTime'

/**
 * Posts' header (design reference "Google data — Posts"), rendered by the shell: "Dashboard / SEO / Google data", the title, a line about where
 * posts show, and the actions: Sync posts (kept: it pulls the latest views and clicks from Google) and the mint "+ New post". Renders nothing
 * itself. Click handlers go through a ref so a new function from the page on every render does not rebuild the header (that would loop).
 */
export default function PostsHeader({ businessName, lastSyncedAt, syncing, onSync, onCreatePost }) {
  const handlers = useRef({ onSync, onCreatePost })
  useEffect(() => { handlers.current = { onSync, onCreatePost } })
  const sync = useCallback(() => handlers.current.onSync?.(), [])
  const create = useCallback(() => handlers.current.onCreatePost?.(), [])
  const hasPage = Boolean(onSync || onCreatePost)

  const header = useMemo(() => ({
    title: 'Posts',
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'SEO' }, { label: 'Google data', href: '/app/google-visibility/search-console' }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="ps-meta">
        <span className="block">Posts on your Google profile{businessName ? <> · <strong className="text-foreground">{businessName}</strong></> : null}</span>
        <span className="block">
          Shown in Search and Maps
          {lastSyncedAt ? <span data-testid="ps-synced"> · synced {formatRelativeTime(lastSyncedAt)}</span> : null}
        </span>
      </span>
    ),
    actions: hasPage ? (
      <>
        <Button type="button" variant="outline" onClick={sync} disabled={syncing} data-testid="ps-sync">
          {syncing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
          {syncing ? 'Syncing…' : 'Sync posts'}
        </Button>
        <Button type="button" variant="accent" onClick={create} data-testid="ps-new">
          <Plus className="size-4" aria-hidden /> New post
        </Button>
      </>
    ) : null,
  }), [businessName, lastSyncedAt, syncing, hasPage, sync, create])

  usePageHeader(header)
  return null
}
