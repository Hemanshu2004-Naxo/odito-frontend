"use client"

import { bottomNavItems } from "./sidebar-config"
import { SidebarItem } from "./SidebarItem"

// User details are handled in site-header; Notifications has no page yet, so
// only Settings is listed here.
const settingsItem = bottomNavItems.find((item) => item.id === "settings")

/**
 * Bottom of the sidebar: a grey 40px Settings link.
 *
 * @param {{ isCollapsed?: boolean }} props
 */
export function SidebarFooter({ isCollapsed = false }) {
  if (!settingsItem) return null
  return (
    <div className={isCollapsed ? "flex flex-col gap-0.5 px-2.5" : "flex flex-col gap-2.5"}>
      <SidebarItem item={settingsItem} isCollapsed={isCollapsed} tone="muted" />
    </div>
  )
}
