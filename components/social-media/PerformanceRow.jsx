"use client"

import { MoreHorizontal } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CALENDAR_PLATFORM_META } from '@/lib/socialMediaAIDummyData'
import { SocialMediaImage } from './SocialMediaImage'

/** One row of the Top-performing content table. */
export function PerformanceRow({ post, onViewDetails, onOpenInStudio, onDuplicate }) {
  const platform = CALENDAR_PLATFORM_META[post.platform]
  const PlatformIcon = platform.icon

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto_auto_auto] items-center gap-4 border-b border-line-row py-3 last:border-0">
      <div className="flex min-w-0 items-center gap-3">
        <SocialMediaImage imageId={post.imageId} className="h-11 w-11 shrink-0 rounded-control" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{post.title}</p>
          <p className="text-xs text-text-faint">{post.date}</p>
        </div>
      </div>

      <span className="flex items-center gap-1.5 text-sm text-text-soft">
        <span className={`flex h-5 w-5 items-center justify-center rounded-full ${platform.badgeClass}`}>
          <PlatformIcon className="h-2.5 w-2.5" />
        </span>
        {platform.label}
      </span>

      <span className="text-sm font-medium text-text-soft">{post.reach}</span>
      <span className="text-sm font-medium text-text-soft">{post.engagement}</span>
      <span className="text-sm font-medium text-text-soft">{post.clicks}</span>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Post options"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-text-faint transition-colors hover:bg-track hover:text-text-soft"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48 border-line bg-card text-text-soft shadow-lg">
          <DropdownMenuItem onClick={() => onViewDetails?.(post)} className="text-sm focus:bg-indigo-surface focus:text-indigo">
            View post details
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onOpenInStudio?.(post)} className="text-sm focus:bg-indigo-surface focus:text-indigo">
            Open in Creative Studio
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onDuplicate?.(post)} className="text-sm focus:bg-indigo-surface focus:text-indigo">
            Duplicate for next month
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export default PerformanceRow
