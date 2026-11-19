"use client"

import Link from "next/link"
import { Video } from "lucide-react"
import { bottomNavItems, weeklyVideoCard } from "./sidebar-config"
import { SidebarItem } from "./SidebarItem"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

// User details are handled in site-header; Notifications has no page yet, so
// only Settings is listed here.
const settingsItem = bottomNavItems.find((item) => item.id === "settings")

/**
 * Bottom of the sidebar (design reference): the dark "New this week" video
 * card (16px radius, ink fill, mint eyebrow with a pulsing violet dot), then
 * a grey 40px Settings link.
 *
 * @param {{ isCollapsed?: boolean }} props
 */
export function SidebarFooter({ isCollapsed = false }) {
  if (isCollapsed) {
    return (
      <div className="flex flex-col gap-0.5 px-2.5">
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <Link
              href={weeklyVideoCard.href}
              aria-label={`${weeklyVideoCard.eyebrow}: ${weeklyVideoCard.title}`}
              className="flex h-10 items-center justify-center rounded-control bg-ink text-mint outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/40"
            >
              <Video className="size-[18px]" aria-hidden="true" />
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8} className="text-xs font-semibold">
            {weeklyVideoCard.title}
          </TooltipContent>
        </Tooltip>
        {settingsItem && <SidebarItem item={settingsItem} isCollapsed tone="muted" />}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2.5">
      <Link
        href={weeklyVideoCard.href}
        className="flex flex-col gap-1.5 rounded-tile bg-ink p-3.5 text-white outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/40"
      >
        <span className="flex items-center gap-2 text-[12px] font-bold text-mint">
          <span className="relative flex size-[7px]" aria-hidden="true">
            <span className="absolute inset-0 animate-ping rounded-full bg-accent-violet-light opacity-55 motion-reduce:hidden" />
            <span className="relative size-[7px] rounded-full bg-accent-violet-light" />
          </span>
          {weeklyVideoCard.eyebrow}
        </span>
        <span className="text-[14px] font-bold">{weeklyVideoCard.title}</span>
        <span className="text-[12px] text-on-ink">{weeklyVideoCard.description}</span>
      </Link>
      {settingsItem && <SidebarItem item={settingsItem} tone="muted" />}
    </div>
  )
}
