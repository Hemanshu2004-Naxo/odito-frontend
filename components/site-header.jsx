"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { IconLogout } from "@tabler/icons-react"
import { Menu, Plus, User, Settings, CreditCard, Download } from "lucide-react"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { useExportPDF } from "@/hooks/useExportPDF"
import { useProject } from "@/contexts/ProjectContext"
import { useAuth } from "@/contexts/AuthContext"
import { useSidebarStore } from "@/components/sidebar/sidebar-store"
import { sidebarSections } from "@/components/sidebar/sidebar-config"
import { useIsCompactNav } from "@/hooks/use-mobile"
import { usePageHeaderConfig } from "@/components/layout/page-header-context"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ThemeToggle } from "@/components/theme-toggle"
import { CreditLimitDialog } from "@/components/dashboard/CreditLimitDialog"
import { getRemainingCredits, getRemainingPages } from "@/lib/subscription"

// Sidebar sections that sit under "SEO" in the design reference's breadcrumb
// ("Dashboard / SEO / Rankings & traffic").
const SEO_SECTION_IDS = new Set(["site-audit", "domain-overview", "off-page", "ai-search", "google-data"])

// Where the design reference's page title differs from the sidebar label. Used as the server-rendered
// default so the title doesn't change when the page sets its own header after hydration.
const REFERENCE_TITLES = {
  "/app/onpage": "On-Page issues",
  // Social Media: the titles each page sets (components/social-media/SocialPageHeader.jsx).
  "/app/social-media/ai-strategy": "AI Strategy",
  "/app/social-media/content-calendar": "Content Calendar",
  "/app/social-media/content-approvals": "Content Approvals",
  "/app/social-media/scheduled-posts": "Scheduled Posts",
  "/app/social-media/analytics": "Analytics",
  "/app/social-media/connect-accounts": "Connect your accounts",
  "/app/social-media/business-profile": "Business Profile",
}

// Titles for routes the sidebar does not list.
const FALLBACK_TITLES = {
  "/": "Dashboard",
  "/app/dashboard": "Dashboard",
  "/projects": "Projects",
  "/app/settings": "Settings",
  "/app/settings/profile": "Profile",
  "/app/settings/subscription": "Subscription",
  "/app/deleted-projects": "Deleted projects",
  "/app/pre-audit": "Pre-audit",
}

/**
 * Title + breadcrumb for a route, from the sidebar config (whose labels are
 * the design reference's page names). Exact matches win; otherwise the
 * deepest item whose href is a prefix of the path (e.g. a detail page).
 *
 * @param {string} pathname
 * @returns {{ title: string, breadcrumb: { label: string, href?: string }[] }}
 */
export function getDefaultPageHeader(pathname) {
  if (!pathname || pathname === "/app/dashboard" || pathname === "/") {
    return { title: "Dashboard", breadcrumb: [] }
  }
  let best = null
  for (const section of sidebarSections) {
    for (const item of section.items) {
      const candidates = [...(item.children ?? []).map((c) => ({ ...c, isChild: true })), item]
      for (const c of candidates) {
        if (!c.href || c.href === "/app/dashboard") continue
        const exact = pathname === c.href
        const prefix = pathname.startsWith(`${c.href}/`)
        if (!exact && !prefix) continue
        const score = (exact ? 10000 : 0) + c.href.length + (c.isChild ? 1 : 0)
        if (!best || score > best.score) best = { score, label: c.label, section }
      }
    }
  }
  if (!best) return { title: FALLBACK_TITLES[pathname] ?? "Dashboard", breadcrumb: [] }

  const crumbs = [{ label: "Dashboard", href: "/app/dashboard" }]
  if (SEO_SECTION_IDS.has(best.section.id)) crumbs.push({ label: "SEO" })
  if (best.section.label) crumbs.push({ label: best.section.label, href: best.section.items[0]?.href })
  return { title: REFERENCE_TITLES[pathname] ?? best.label, breadcrumb: crumbs }
}

function initialsOf(user) {
  return `${user?.firstName?.charAt(0) || ""}${user?.lastName?.charAt(0) || ""}`.toUpperCase() || "U"
}

/**
 * The page header from the odito.ai design reference: white bar, 1px bottom
 * line, 16px × 28px padding. Left: breadcrumb (13px) over the h1 (24px; 22px
 * with a subtitle on Dashboard). Right: the page's meta note and actions,
 * then the shell's own actions (kept from the previous header: Add project,
 * Export PDF, theme, account) as 42px controls.
 */
export function SiteHeader({ user }) {
  const pathname = usePathname()
  const router = useRouter()
  const { exportPDF, loading, error } = useExportPDF()
  const { activeProjectId } = useProject()
  const { logout } = useAuth()
  const toggleMobile = useSidebarStore((s) => s.toggleMobile)
  // Hamburger shows whenever the sidebar is an overlay drawer (< 1024px)
  const isMobile = useIsCompactNav()
  const [showCreditDialog, setShowCreditDialog] = useState(false)
  const page = usePageHeaderConfig()

  const defaults = getDefaultPageHeader(pathname)
  const title = page?.title ?? defaults.title
  const breadcrumb = page?.breadcrumb === null ? [] : (page?.breadcrumb ?? defaults.breadcrumb)
  const isDashboardSize = page?.size === "dashboard" || (!page?.size && title === "Dashboard")
  // When the page brings its own header items (reference headers only ever show those), the shell's own
  // Add project / Export PDF shrink to 42px icon buttons so everything stays on one row.
  const compactShell = Boolean(page?.meta || page?.actions)
  const exportLabel = loading ? "Generating PDF…" : "Export PDF"

  const handleExport = async () => {
    if (!activeProjectId) {
      console.error('No active project found');
      return;
    }

    try {
      // Determine report type based on current page
      let reportType = 'seo'; // default

      if (pathname.includes('ai-visibility') || pathname.includes('ai-search')) {
        reportType = 'ai';
      }

      await exportPDF(activeProjectId, reportType);
    } catch (err) {
      console.error('Export failed:', err.message);
    }
  };

  const handleLogout = async () => {
    try {
      await logout()
      window.location.href = '/login'
    } catch (e) {
      console.error('Logout failed', e)
    }
  };

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-3 border-b border-line bg-card px-7 py-4 text-foreground">
      {/* Mobile menu trigger (the sidebar is a drawer below 1024px) */}
      {isMobile && (
        <button
          type="button"
          onClick={toggleMobile}
          className="tap-target -ml-1 flex size-[42px] shrink-0 items-center justify-center rounded-control border border-line bg-card text-text-faint transition-colors hover:border-line-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
          aria-label="Open navigation menu"
        >
          <Menu className="size-[18px]" aria-hidden="true" />
        </button>
      )}

      <div className="flex min-w-[200px] flex-1 flex-col gap-0.5">
        {breadcrumb.length > 0 && (
          <nav aria-label="Breadcrumb" className="text-[13px] text-text-faint">
            {breadcrumb.map((c, i) => (
              <span key={`${c.label}-${i}`}>
                {i > 0 && " / "}
                {c.current ? (
                  <span aria-current="page" className="font-bold text-foreground">{c.label}</span>
                ) : c.href ? (
                  <Link href={c.href} className="text-text-faint hover:text-foreground hover:underline underline-offset-2">
                    {c.label}
                  </Link>
                ) : (
                  c.label
                )}
              </span>
            ))}
          </nav>
        )}
        <h1
          className={isDashboardSize ? "m-0 text-[22px] leading-tight tracking-[-0.02em]" : "m-0 text-[24px] leading-tight"}
          title={title}
        >
          {title}
        </h1>
        {page?.subtitle && <span className="text-[13px] text-text-faint">{page.subtitle}</span>}
      </div>

      {page?.meta && (
        <div className="flex flex-col gap-px text-right text-[12px] text-text-faint">{page.meta}</div>
      )}

      {page?.actions}

      <Button
        variant="outline"
        size={compactShell ? "icon-lg" : "lg"}
        className="tap-target"
        title={compactShell ? "Add project" : undefined}
        onClick={() => {
          if (getRemainingCredits(user) <= 0) {
            setShowCreditDialog(true);
          } else {
            router.push("/onboarding");
          }
        }}
      >
        <Plus strokeWidth={2.5} aria-hidden="true" />
        <span className={compactShell ? "sr-only" : "hidden sm:inline"}>Add project</span>
        {!compactShell && <span className="sr-only sm:hidden">Add project</span>}
      </Button>

      <Button
        variant="outline"
        size={compactShell ? "icon-lg" : "lg"}
        className="tap-target"
        title={compactShell ? exportLabel : undefined}
        onClick={handleExport}
        disabled={loading || !activeProjectId}
      >
        <Download aria-hidden="true" />
        <span className={compactShell ? "sr-only" : "hidden sm:inline"}>{exportLabel}</span>
        {!compactShell && <span className="sr-only sm:hidden">{exportLabel}</span>}
      </Button>

      {error && (
        <span role="alert" className="hidden text-xs text-poor-ink sm:inline">
          {error}
        </span>
      )}

      <ThemeToggle className="tap-target size-[42px] sm:size-[42px] rounded-control border border-line bg-card text-text-faint hover:border-line-hover hover:bg-card hover:text-foreground" />

      {user && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="tap-target shrink-0 cursor-pointer rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
              aria-label="Open account menu"
            >
              <Avatar className="size-[42px] rounded-full">
                <AvatarImage src={user.avatar || undefined} alt="" />
                <AvatarFallback className="rounded-full bg-ink text-[13px] font-extrabold text-mint">
                  {initialsOf(user)}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 rounded-control border border-line bg-popover p-2 text-popover-foreground shadow-popover">
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-3 px-2.5 py-2.5">
                <Avatar className="size-12 rounded-full">
                  <AvatarImage src={user.avatar || undefined} alt="" />
                  <AvatarFallback className="rounded-full bg-ink text-base font-extrabold text-mint">
                    {initialsOf(user)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col text-left">
                  <span className="truncate text-[15px] font-bold leading-tight text-foreground">
                    {`${user.firstName || ''} ${user.lastName || ''}`.trim() || 'User'}
                  </span>
                  <span className="mt-0.5 truncate text-[13px] text-text-faint">
                    {user.email || 'user@example.com'}
                  </span>
                </div>
              </div>
            </DropdownMenuLabel>

            <div className="space-y-1.5 px-2 py-1.5">
              <div className="flex items-center justify-between rounded-control border border-line bg-surface-subtle px-3.5 py-2.5 text-[13px]">
                <span className="font-semibold text-text-soft">Credits Remaining</span>
                <span className="font-extrabold tabular-nums text-foreground">{getRemainingCredits(user)}</span>
              </div>
              <div className="flex items-center justify-between rounded-control border border-line bg-surface-subtle px-3.5 py-2.5 text-[13px]">
                <span className="font-semibold text-text-soft">Pages Remaining</span>
                <span className="font-extrabold tabular-nums text-foreground">{getRemainingPages(user)}</span>
              </div>
            </div>

            <DropdownMenuSeparator className="my-1.5" />

            <DropdownMenuItem
              onClick={() => router.push("/app/settings/profile")}
              className="flex cursor-pointer items-center gap-3 rounded-[9px] px-3.5 py-2.5 text-[14px] font-semibold text-foreground focus:bg-nav-hover focus:text-foreground"
            >
              <User size={18} className="text-text-faint" aria-hidden="true" />
              Profile
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={() => router.push("/app/settings")}
              className="flex cursor-pointer items-center gap-3 rounded-[9px] px-3.5 py-2.5 text-[14px] font-semibold text-foreground focus:bg-nav-hover focus:text-foreground"
            >
              <Settings size={18} className="text-text-faint" aria-hidden="true" />
              Settings
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={() => router.push("/app/settings/subscription")}
              className="flex cursor-pointer items-center gap-3 rounded-[9px] px-3.5 py-2.5 text-[14px] font-semibold text-foreground focus:bg-nav-hover focus:text-foreground"
            >
              <CreditCard size={18} className="text-text-faint" aria-hidden="true" />
              Billing
            </DropdownMenuItem>

            <DropdownMenuSeparator className="my-1.5" />

            <DropdownMenuItem onClick={handleLogout} className="flex cursor-pointer items-center gap-3 rounded-[9px] px-3.5 py-2.5 text-[14px] font-semibold text-poor-ink focus:bg-poor-surface-soft focus:text-poor-ink">
              <IconLogout size={18} aria-hidden="true" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <CreditLimitDialog
        open={showCreditDialog}
        onClose={() => setShowCreditDialog(false)}
      />
    </header>
  );
}
