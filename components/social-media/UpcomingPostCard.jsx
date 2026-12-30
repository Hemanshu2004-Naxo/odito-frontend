"use client"

import Link from 'next/link'
import { Facebook, Instagram, MoreVertical } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SocialMediaImage } from './SocialMediaImage'

const PLATFORM_META = {
  facebook: { Icon: Facebook, className: 'bg-[#1877F2] text-white' },
  instagram: { Icon: Instagram, className: 'bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white' },
}

/** Tile for one REAL upcoming scheduled post (mapped by lib/socialMedia/postMapper.js). Editing happens in Scheduled Posts. */
export function UpcomingPostCard({ post }) {
  const meta = PLATFORM_META[post.platform]
  const PlatformIcon = meta?.Icon
  const href = `/app/social-media/scheduled-posts?tab=scheduled&post=${encodeURIComponent(post.id)}`

  return (
    <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-tile border border-line bg-card transition-colors hover:border-line-hover" data-testid={`upcoming-${post.id}`}>
      <SocialMediaImage src={post.imageSrc} className="h-28 w-full">
        {PlatformIcon && (
          <span className={`absolute left-2.5 top-2.5 flex size-6 items-center justify-center rounded-full ${meta.className}`} aria-hidden="true">
            <PlatformIcon className="size-3" />
          </span>
        )}
      </SocialMediaImage>
      <div className="flex items-start justify-between gap-2 px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-[12px] font-bold text-text-faint">
            {post.date} &middot; {post.time}{post.zone ? ` ${post.zone}` : ''}
          </p>
          <p className="mt-0.5 truncate text-[13px] font-bold text-foreground" title={post.title}>{post.title}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex size-7 shrink-0 items-center justify-center rounded-md text-text-faint transition-colors hover:bg-surface-subtle hover:text-foreground"
              aria-label="More options"
            >
              <MoreVertical className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem asChild>
              <Link href={href}>Edit schedule</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

export default UpcomingPostCard
