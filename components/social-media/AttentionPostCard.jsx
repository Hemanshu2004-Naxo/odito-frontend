"use client"

import Link from 'next/link'
import { Facebook, Instagram, Image as ImageIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SocialMediaImage } from './SocialMediaImage'

const PLATFORM_ICON = { facebook: Facebook, instagram: Instagram }

/**
 * One row in the "Needs your attention" list — a REAL failed publication
 * (mapped by lib/socialMedia/postMapper.js). The badge reflects why it needs
 * attention (reconnect / unknown outcome / missed / failed) and Review opens
 * it in Scheduled Posts' Failed tab.
 */
export function AttentionPostCard({ post }) {
  const PlatformIcon = PLATFORM_ICON[post.platform] || ImageIcon
  const kind = post.failure?.kind
  const badge = kind === 'reconnect' ? 'Reconnect required'
    : kind === 'unknown' ? 'Outcome unknown'
      : kind === 'missed' ? 'Missed schedule'
        : kind === 'approval' ? 'Approval required'
          : 'Failed to publish'
  const needsAction = kind === 'unknown' || kind === 'reconnect' || kind === 'missed' || kind === 'approval'
  const badgeClass = needsAction ? 'border-fair-border bg-fair-surface text-fair-ink' : 'border-poor-border bg-poor-surface text-poor-ink'

  return (
    <div className="flex items-center gap-3.5 py-3" data-testid={`attention-${post.id}`}>
      <SocialMediaImage src={post.imageSrc} className="size-12 shrink-0 rounded-tile" />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="truncate text-[14px] font-bold text-foreground" title={post.title}>{post.title}</p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-text-faint">
          <span className={`rounded-chip border px-2 py-px text-[11px] font-bold ${badgeClass}`}>{badge}</span>
          <span className="inline-flex items-center gap-1 capitalize">
            <PlatformIcon className="size-3" aria-hidden="true" />
            {post.platform}
          </span>
          <span aria-hidden>&middot;</span>
          <span>{post.media.length ? (post.mediaType === 'video' ? 'Video' : 'Photo') : 'Text'}</span>
        </div>
      </div>

      <Button asChild size="sm" className="shrink-0">
        <Link href={`/app/social-media/scheduled-posts?tab=failed&post=${encodeURIComponent(post.id)}`}>Review</Link>
      </Button>
    </div>
  )
}

export default AttentionPostCard
