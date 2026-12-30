"use client"

import { useEffect, useCallback, useRef } from "react"
import { usePathname } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"
import { TooltipProvider } from "@/components/ui/tooltip"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { useSidebarStore } from "./sidebar-store"
import { SidebarHeader } from "./SidebarHeader"
import { WorkspaceSwitcher } from "./WorkspaceSwitcher"
import { SidebarNav } from "./SidebarNav"
import { SidebarFooter } from "./SidebarFooter"
import { getSidebarGroups, getPrimaryNavItems } from "./sidebar-config"
import { revealCurrentLink } from "./reveal-current-link"
import { useIsCompactNav } from "@/hooks/use-mobile"
import { useProject } from "@/contexts/ProjectContext"

// Design reference: the sidebar is 236px wide.
const SIDEBAR_WIDTH = 236
const SIDEBAR_COLLAPSED_WIDTH = 64

export function ElevenSidebar({ user }) {
  const { isCollapsed, isMobileOpen, toggleCollapse, setMobileOpen } =
    useSidebarStore()
  // "mobile" here = compact nav: sidebar becomes an overlay drawer below 1024px
  const isMobile = useIsCompactNav()
  const { activeProject } = useProject()
  const pathname = usePathname()

  // The drawer is the nav on phones AND tablets (< 1024px): close it once a
  // navigation lands, otherwise it stays open over the page it just opened.
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname, setMobileOpen])

  // Entries marked `hidden` in sidebar-config.js are not shown at all (their pages and routes are untouched).
  const primaryItems = getPrimaryNavItems()
  const groups = getSidebarGroups().map((group) => ({
    ...group,
    sections: group.sections.map((section) => ({
      ...section,
      items: section.items.filter((item) =>
        item.id === "pre-audit" ? !!activeProject?.pre_audit_id : true
      ),
    })),
  }))

  // Keyboard shortcut: Ctrl/Cmd + B to toggle
  const handleKeyDown = useCallback(
    (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "b") {
        e.preventDefault()
        if (isMobile) {
          setMobileOpen(!isMobileOpen)
        } else {
          toggleCollapse()
        }
      }
    },
    [isMobile, isMobileOpen, toggleCollapse, setMobileOpen]
  )

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  const collapsed = !isMobile && isCollapsed

  // Bring the current page's link (and its group heading) into view: on Google data pages it is below the fold otherwise.
  // Runs again when the drawer opens or the rail collapses, since both re-lay the list. One frame later so the drawer has mounted.
  const scrollRef = useRef(null)
  useEffect(() => {
    const frame = requestAnimationFrame(() => revealCurrentLink(scrollRef.current))
    return () => cancelAnimationFrame(frame)
  }, [pathname, collapsed, isMobileOpen])

  // Design reference: 20px × 14px padding, 18px between logo row, project card, links and footer.
  const sidebarContent = (
    <div className={`flex h-full flex-col gap-[18px] py-5 ${collapsed ? "px-0" : "px-3.5"}`}>
      {/* Sticky top: Header + Workspace Switcher */}
      <div className="flex shrink-0 flex-col gap-[18px]">
        <SidebarHeader isCollapsed={collapsed} showToggle={!isMobile} />
        <WorkspaceSwitcher isCollapsed={collapsed} />
      </div>

      {/* Scrollable middle: Navigation (thin scrollbar so it is clear there are more links below) */}
      <div ref={scrollRef} className="eleven-sidebar-scroll scrollbar-thin -mx-1 flex-1 overflow-y-auto overflow-x-hidden px-1">
        <SidebarNav primaryItems={primaryItems} groups={groups} isCollapsed={collapsed} />
      </div>

      {/* Sticky bottom: Footer */}
      <div className="shrink-0">
        <SidebarFooter isCollapsed={collapsed} user={user} />
      </div>
    </div>
  )

  // Mobile: Sheet/drawer
  if (isMobile) {
    return (
      <Sheet open={isMobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-[280px] sidebar-surface p-0 [&>button]:hidden"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
            <SheetDescription>Main navigation sidebar</SheetDescription>
          </SheetHeader>
          <TooltipProvider delayDuration={0}>
            {sidebarContent}
          </TooltipProvider>
        </SheetContent>
      </Sheet>
    )
  }

  // Desktop: Fixed sidebar
  return (
    <TooltipProvider delayDuration={0}>
      <motion.aside
        className={cn(
          "eleven-sidebar fixed inset-y-0 left-0 z-30 flex flex-col sidebar-surface",
          "hidden lg:flex"
        )}
        initial={false}
        animate={{
          width: isCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH,
        }}
        transition={{
          type: "spring",
          stiffness: 300,
          damping: 30,
          mass: 0.8,
        }}
      >
        {sidebarContent}
      </motion.aside>

      {/* Spacer to push main content */}
      <motion.div
        className="hidden shrink-0 lg:block"
        initial={false}
        animate={{
          width: isCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH,
        }}
        transition={{
          type: "spring",
          stiffness: 300,
          damping: 30,
          mass: 0.8,
        }}
      />
    </TooltipProvider>
  )
}
