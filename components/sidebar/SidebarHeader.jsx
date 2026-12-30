"use client"

import Image from "next/image"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { PanelLeftClose, PanelLeft } from "lucide-react"
import { useSidebarStore } from "./sidebar-store"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/**
 * Sidebar top row (design reference): the odito wordmark at 44px tall and a
 * 36px square collapse button (10px radius, 1px line). Collapsed = the mark.
 *
 * @param {{ isCollapsed?: boolean, showToggle?: boolean }} props
 *   showToggle: false in the mobile drawer, which closes instead of collapsing
 */
export function SidebarHeader({ isCollapsed = false, showToggle = true }) {
  const toggleCollapse = useSidebarStore((s) => s.toggleCollapse)

  return (
    <div
      className={cn(
        "flex items-center gap-2",
        isCollapsed ? "flex-col justify-center" : "justify-between pt-0.5 pr-1 pb-0.5 pl-2"
      )}
    >
      <Link href="/app/dashboard" className="flex items-center" aria-label="odito dashboard">
        {/* Brand kit: deep-colour wordmark on light themes, bright wordmark on dark. Collapsed = the mark. */}
        <Image
          src={isCollapsed ? "/logo/odito-mark-on-light.png" : "/logo/odito-logo-on-light.png"}
          alt=""
          width={isCollapsed ? 512 : 1200}
          height={isCollapsed ? 512 : 424}
          className="block object-contain dark:hidden"
          style={{ height: isCollapsed ? 28 : 44, width: "auto" }}
          sizes={isCollapsed ? "28px" : "125px"}
          priority
        />
        <Image
          src={isCollapsed ? "/logo/odito-mark-on-dark.png" : "/logo/odito-logo-on-dark.png"}
          alt=""
          aria-hidden="true"
          width={isCollapsed ? 512 : 1200}
          height={isCollapsed ? 512 : 424}
          className="hidden object-contain dark:block"
          style={{ height: isCollapsed ? 28 : 44, width: "auto" }}
          sizes={isCollapsed ? "28px" : "125px"}
          priority
        />
      </Link>

      {showToggle && (
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={toggleCollapse}
              className={cn(
                "flex size-9 flex-none items-center justify-center rounded-md border border-sidebar-border bg-sidebar text-sidebar-icon",
                "transition-colors duration-200 hover:border-line-hover hover:text-sidebar-hover-foreground",
                "outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/40"
              )}
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isCollapsed ? (
                <PanelLeft className="size-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="size-4" aria-hidden="true" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8} className="text-xs font-semibold">
            {isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}
