"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { matchesHref } from "./active-route"

/**
 * Top-level sidebar link from the odito.ai design reference (Dashboard,
 * AI Agent, Settings): 42px, 12px radius, 18px icon, 14px / 600 ink label;
 * current = ink fill, white, 700. Hover = #EEF1FB.
 *
 * Also the collapsed icon rail's link (icon only, label in a tooltip).
 *
 * @param {Object} props
 * @param {{ label: string, href: string, icon: React.ComponentType<any>, badge?: string }} props.item
 * @param {boolean} [props.isCollapsed]
 * @param {boolean} [props.exact]   only the exact path counts as current (default: path prefix too)
 * @param {"default" | "muted"} [props.tone]  muted = the footer's grey Settings link (40px)
 * @param {boolean} [props.active]  set by a caller that already knows the current link of its group (overrides the path match)
 */
export function SidebarItem({ item, isCollapsed = false, exact = false, tone = "default", active }) {
  const pathname = usePathname()
  const isActive = active ?? (exact ? pathname === item.href : matchesHref(pathname, item.href))
  const Icon = item.icon

  const content = (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-3 rounded-control px-3 text-[14px] transition-colors duration-200",
        "outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/40",
        tone === "muted" ? "h-10" : "h-[42px]",
        isActive
          ? "bg-sidebar-active font-bold text-sidebar-active-foreground"
          : cn(
              "font-semibold hover:bg-sidebar-hover hover:text-sidebar-hover-foreground",
              tone === "muted" ? "text-sidebar-muted" : "text-sidebar-foreground"
            ),
        isCollapsed && "justify-center px-0"
      )}
      aria-current={isActive ? "page" : undefined}
      aria-label={isCollapsed ? item.label : undefined}
    >
      <Icon className="size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
      {!isCollapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
      {!isCollapsed && item.badge && (
        <span className="rounded-full bg-mint px-[7px] py-0.5 text-[10px] font-extrabold text-on-mint">
          {item.badge}
        </span>
      )}
    </Link>
  )

  if (!isCollapsed) return content

  return (
    <Tooltip delayDuration={0}>
      <TooltipTrigger asChild>{content}</TooltipTrigger>
      <TooltipContent side="right" align="center" sideOffset={8} className="text-xs font-semibold">
        {item.label}
      </TooltipContent>
    </Tooltip>
  )
}
