"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { currentLinkHref } from "./active-route"

/**
 * One labelled group inside a top-level sidebar group (design reference:
 * "SITE AUDIT", "RANKINGS & TRAFFIC" …).
 *
 * The label is a heading, not a link, and has to look like one: 11px / 800
 * uppercase in ink, an optional "New" pill, then a hairline to the right edge.
 * Its links hang below it, indented on their own vertical rule. Links: text-only, 34px, 9px radius, 13px /
 * 500 grey; the current one ink-filled, white, 800. An item's `children` sit
 * under it indented (26px, 12.5px) — reference: Business Profile › Reviews.
 *
 * @param {{ section: { id: string, label?: string | null, isNew?: boolean, ariaLabel?: string,
 *   items: { id: string, label: string, href: string, children?: { id: string, label: string, href: string }[] }[] } }} props
 */
export function SidebarSection({ section }) {
  const pathname = usePathname()
  const links = section.items.flatMap((item) => [
    { ...item, depth: 0 },
    ...(item.children ?? []).map((c) => ({ ...c, depth: 1 })),
  ])
  const current = currentLinkHref(pathname, links)

  return (
    <div className="flex flex-col gap-px" data-sidebar-section={section.id}>
      {section.label && (
        <div className="flex cursor-default select-none items-center gap-1.5 pt-3.5 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.07em] text-sidebar-foreground">
          <span className="whitespace-nowrap">{section.label}</span>
          {section.isNew && (
            <span className="rounded-full bg-good-surface-strong px-1.5 py-px text-[10px] tracking-normal normal-case text-good-ink-strong">
              New
            </span>
          )}
          <span className="ml-1 h-px min-w-2 flex-1 bg-sidebar-foreground/20" aria-hidden="true" />
        </div>
      )}
      <nav
        className={cn("flex flex-col gap-px", section.label && "ml-1 border-l-[1.5px] border-sidebar-foreground/20 pl-2")}
        aria-label={section.ariaLabel || section.label || "Navigation"}
      >
        {links.map((link) => {
          const isActive = link.href === current
          return (
            <Link
              key={link.id}
              href={link.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex h-[34px] items-center rounded-[9px] pr-2.5 transition-colors duration-200",
                "outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/40",
                link.depth ? "pl-[26px] text-[12.5px]" : "pl-2.5 text-[13px]",
                isActive
                  ? "bg-sidebar-active font-extrabold text-sidebar-active-foreground"
                  : "font-medium text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-hover-foreground"
              )}
            >
              <span className="truncate">{link.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
