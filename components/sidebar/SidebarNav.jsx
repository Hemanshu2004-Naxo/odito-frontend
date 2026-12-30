"use client"

import { usePathname } from "next/navigation"
import { SidebarItem } from "./SidebarItem"
import { SidebarNavGroup } from "./SidebarNavGroup"
import { currentLinkHref } from "./active-route"

/**
 * The sidebar's main links: primary items (Dashboard, AI Agent), then the
 * top-level groups (SEO, Report, History).
 *
 * Collapsed (64px icon rail): every link becomes an icon with a tooltip,
 * groups separated by a short rule, so each page stays one click away.
 *
 * @param {{ primaryItems: any[], groups: any[], isCollapsed?: boolean }} props
 */
const EXACT_HREFS = new Set(["/app/dashboard", "/system-admin"])
const isExact = (item) => EXACT_HREFS.has(item.href)

export function SidebarNav({ primaryItems = [], groups = [], isCollapsed = false }) {
  const pathname = usePathname()
  const holder = groups.find((g) => currentLinkHref(pathname, g.sections.flatMap((s) => s.items.flatMap((i) => [i, ...(i.children ?? [])])))) || null
  if (isCollapsed) {
    return (
      <nav aria-label="Main" className="flex flex-col gap-0.5 px-2.5">
        {primaryItems.map((item) => (
          <SidebarItem key={item.id} item={item} isCollapsed exact={isExact(item)} />
        ))}
        {groups.map((group) => {
          // One current link per group (a parent such as Social Media's Overview is not lit on its sub-pages).
          const items = group.sections.flatMap((s) => s.items)
          const current = currentLinkHref(pathname, items)
          return (
            <div key={group.id} className="flex flex-col gap-0.5">
              <div className="mx-auto my-1.5 h-px w-5 bg-sidebar-border" aria-hidden="true" />
              {items.map((item) => (
                <SidebarItem key={item.id} item={item} isCollapsed active={item.href === current} />
              ))}
            </div>
          )
        })}
      </nav>
    )
  }

  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {primaryItems.map((item) => (
        <SidebarItem key={item.id} item={item} exact={isExact(item)} />
      ))}
      {groups.map((group) => (
        // On a page inside one group, the other groups start collapsed, so the current page's links stay in view
        // (the long SEO group would otherwise push Social Media below the fold). Elsewhere every group starts open.
        <SidebarNavGroup key={group.id} group={group} defaultOpen={!holder || holder.id === group.id} />
      ))}
    </nav>
  )
}
