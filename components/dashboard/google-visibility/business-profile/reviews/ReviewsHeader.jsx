"use client"

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Filter, Link2, LineChart, List } from 'lucide-react'
import { usePageHeader } from '@/components/layout/page-header-context'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/segmented-control'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu'
import { formatReviewDate } from '@/lib/businessProfileReviews'
import { RANGE_OPTIONS } from './analytics/analyticsFormat'

/**
 * Reviews' header (design reference "Google data — Reviews"), rendered by the shell: "Dashboard / SEO / Google data", the title, "Google reviews ·
 * business" with the sync date, and "Get review link" (copies the link patients use to leave a review, only when Google returned one).
 * "Reply to all with AI" is not here: there is no AI reply drafting. Renders nothing itself.
 *
 * The page's own tabs sit under the header (Overview / Reviews / Posts, then the List / Insights switch below).
 */
export default function ReviewsHeader({ businessName, syncedAt, reviewLink }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const linkRef = useRef(reviewLink)
  useEffect(() => { linkRef.current = reviewLink })
  const hasLink = Boolean(reviewLink)

  const header = useMemo(() => ({
    title: 'Reviews',
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'SEO' }, { label: 'Google data', href: '/app/google-visibility/search-console' }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="rv-meta">
        <span className="block">Google reviews{businessName ? <> · <strong className="text-foreground">{businessName}</strong></> : null}</span>
        {syncedAt ? <span className="block" data-testid="rv-synced">Synced {formatReviewDate(syncedAt)}</span> : null}
      </span>
    ),
    actions: hasLink ? (
      <Button
        type="button" variant="outline" data-testid="rv-link"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(linkRef.current)
            setCopied(true)
            clearTimeout(timer.current)
            timer.current = setTimeout(() => setCopied(false), 2000)
          } catch {
            window.open(linkRef.current, '_blank', 'noopener,noreferrer')
          }
        }}
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
        {copied ? 'Link copied' : 'Get review link'}
      </Button>
    ) : null,
  }), [businessName, syncedAt, hasLink, copied])

  usePageHeader(header)
  return null
}

const VIEW_OPTIONS = [
  { value: 'list', label: 'List', icon: List },
  { value: 'insights', label: 'Insights', icon: LineChart },
]

/** "List | Insights" switch: the reference's segmented control. */
export function ViewTabs({ view, onChange }) {
  return <SegmentedControl label="Reviews view" options={VIEW_OPTIONS} value={view} onChange={onChange} />
}

/** "Filter" menu: the same shared date range as the chips in every Insights card (also the easiest way to change it on a phone). */
export function RangeFilterMenu({ range, onChange }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline">
          <Filter className="size-4" aria-hidden /> Filter
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuLabel>Date range</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={range} onValueChange={onChange}>
          {RANGE_OPTIONS.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>{o.long}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
