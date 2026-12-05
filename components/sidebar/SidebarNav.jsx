"use client"

import { SidebarItem } from "./SidebarItem"
import { SidebarNavGroup } from "./SidebarNavGroup"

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
  if (isCollapsed) {
    return (
      <nav aria-label="Main" className="flex flex-col gap-0.5 px-2.5">
        {primaryItems.map((item) => (
          <SidebarItem key={item.id} item={item} isCollapsed exact={isExact(item)} />
        ))}
        {groups.map((group) => (
          <div key={group.id} className="flex flex-col gap-0.5">
            <div className="mx-auto my-1.5 h-px w-5 bg-sidebar-border" aria-hidden="true" />
            {group.sections.flatMap((s) => s.items).map((item) => (
              <SidebarItem key={item.id} item={item} isCollapsed />
            ))}
          </div>
        ))}
      </nav>
    )
  }

  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {primaryItems.map((item) => (
        <SidebarItem key={item.id} item={item} exact={isExact(item)} />
      ))}
      {groups.map((group) => (
        <SidebarNavGroup key={group.id} group={group} />
      ))}
    </nav>
  )
}
