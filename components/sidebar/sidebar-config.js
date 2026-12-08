import {
  LayoutGrid,
  Sparkle,
  Search,
  Settings,
  Bell,
  Users,
  Share2,
  Sparkles,
  Video,
  History,
  FileText,
  Wrench,
  Accessibility,
  Gauge,
  LayoutDashboard,
  BarChart3,
  TrendingUp,
  Link2,
  MessageSquare,
  Globe,
  Eye,
  MousePointer2,
  MapPin,
  BrainCircuit,
  ListChecks,
  Home,
  CalendarDays,
  CheckSquare,
  Send,
} from "lucide-react"

/**
 * Sidebar navigation — structure from the odito.ai design reference
 * (approved 2026-11-19):
 *
 *   Dashboard
 *   AI Agent  [New]                         (/app/agent, Phase 5)
 *   SEO ▾
 *     SITE AUDIT · RANKINGS & TRAFFIC · OFF-PAGE [New] · AI SEARCH · GOOGLE DATA
 *   Social Media ▾ · Report ▾ · History ▾    (not in the reference; same style as SEO)
 *   ── bottom: weekly video card, Settings
 *
 * `group` puts a section inside a top-level collapsible group (`navGroups`);
 * a visible section without `group` becomes a top-level group of its own.
 * `hidden: true` keeps an entry out of the sidebar (its pages and routes still exist).
 * Sub-items are text-only in the reference; `icon` is used by the collapsed icon rail.
 * `children` render as indented sub-items under their parent (reference: Business
 * Profile › Reviews / Posts).
 */

/** Top-level links above the groups. */
export const primaryNavItems = [
  { id: "dashboard", label: "Dashboard", href: "/app/dashboard", icon: LayoutGrid },
  {
    id: "agent",
    label: "AI Agent",
    href: "/app/agent",
    icon: Sparkle,
    badge: "New",
  },
  { id: "weekly", label: "This week", href: "/app/weekly", icon: ListChecks },
]

/** Top-level collapsible groups; `sectionIds` render in this order inside the group. */
export const navGroups = [
  {
    id: "seo",
    label: "SEO",
    icon: Search,
    sectionIds: ["site-audit", "domain-overview", "off-page", "ai-search", "google-data"],
  },
]

export const sidebarSections = [
  {
    id: "site-audit",
    label: "Site audit",
    group: "seo",
    items: [
      { id: "onpage", label: "On-Page", href: "/app/onpage", icon: FileText },
      { id: "technical-checks", label: "Technical", href: "/app/technicalchecks", icon: Wrench },
      { id: "accessibility", label: "Accessibility", href: "/app/accessibility", icon: Accessibility },
      { id: "pagespeed", label: "Performance", href: "/app/pagespeed", icon: Gauge },
    ],
  },
  {
    id: "domain-overview",
    label: "Rankings & traffic",
    group: "seo",
    items: [
      { id: "domain-overview", label: "Domain overview", href: "/app/domain-overview", icon: LayoutDashboard },
      { id: "traffic-history", label: "Traffic", href: "/app/traffic-history", icon: BarChart3 },
      { id: "keywords", label: "Keyword ranking", href: "/app/keywords", icon: TrendingUp },
      { id: "organic-keywords", label: "All keywords", href: "/app/organic-keywords", icon: Search },
      { id: "competitors", label: "Competitors", href: "/app/competitors", icon: Users },
    ],
  },
  {
    id: "off-page",
    label: "Off-page",
    group: "seo",
    isNew: true,
    items: [
      { id: "off-page-overview", label: "Backlink overview", href: "/app/backlinks/overview", icon: Link2 },
      { id: "off-page-backlinks", label: "Backlinks", href: "/app/backlinks/list", icon: Link2 },
      { id: "off-page-anchors", label: "Anchors", href: "/app/backlinks/anchors", icon: MessageSquare },
      { id: "off-page-referring-domains", label: "Linking sites", href: "/app/referring-domains", icon: Globe },
      { id: "off-page-top-pages", label: "Top linked pages", href: "/app/backlinks/top-pages", icon: FileText },
    ],
  },
  {
    id: "ai-search",
    label: "AI search",
    group: "seo",
    items: [
      {
        id: "google-ai-overview-overview",
        label: "AI Visibility",
        href: "/app/google-ai-overview",
        icon: Eye,
        // Not in the reference; kept so these pages stay reachable.
        children: [
          { id: "google-ai-overview-questions", label: "Questions", href: "/app/google-ai-overview/questions" },
          { id: "google-ai-overview-results", label: "Answers & citations", href: "/app/google-ai-overview/results" },
          { id: "google-ai-overview-history", label: "History", href: "/app/google-ai-overview/history" },
        ],
      },
      { id: "aeo-hub", label: "AEO", href: "/app/aeo-hub", icon: MessageSquare },
      { id: "aiso", label: "AISO", href: "/app/aiso", icon: BrainCircuit },
      { id: "geo-hub", label: "GEO", href: "/app/geo-hub", icon: Globe },
    ],
  },
  {
    id: "google-data",
    label: "Google data",
    group: "seo",
    items: [
      { id: "google-visibility-search-console", label: "Search Console", href: "/app/google-visibility/search-console", icon: MousePointer2 },
      { id: "google-visibility-analytics", label: "Analytics", href: "/app/google-visibility/analytics", icon: BarChart3 },
      {
        id: "google-visibility-business-profile",
        label: "Business Profile",
        href: "/app/google-visibility/business-profile",
        icon: MapPin,
        children: [
          { id: "google-visibility-business-profile-reviews", label: "Reviews", href: "/app/google-visibility/business-profile/reviews" },
          { id: "google-visibility-business-profile-posts", label: "Posts", href: "/app/google-visibility/business-profile/posts" },
        ],
      },
    ],
  },
  {
    id: "leads",
    label: "Leads",
    icon: Users,
    hidden: true, // not shown in the sidebar for now; the pages and routes still exist. Remove this line to show it again.
    items: [
      {
        id: "leads-all",
        label: "All Leads",
        href: "/app/leads",
        icon: Users,
      },
    ],
  },
  {
    id: "social-media",
    label: "Social Media",
    icon: Share2,
    // The Social Media AI module (/app/social-media/*) in the dashboard shell (2026-12-07). Same six destinations the module had in its own sidebar;
    // `also` = older pages that light up the destination they belong to.
    // The old /app/social page keeps its route but is no longer listed.
    items: [
      { id: "social-media-overview", label: "Overview", href: "/app/social-media", icon: Home, also: ["/app/social-media/analytics"] },
      { id: "social-media-strategy", label: "Strategy", href: "/app/social-media/ai-strategy", icon: Sparkles },
      { id: "social-media-calendar", label: "Calendar", href: "/app/social-media/content-calendar", icon: CalendarDays, also: ["/app/social-media/creative-studio"] },
      { id: "social-media-review", label: "Review", href: "/app/social-media/content-approvals", icon: CheckSquare },
      { id: "social-media-publishing", label: "Publishing", href: "/app/social-media/scheduled-posts", icon: Send },
      {
        id: "social-media-settings",
        label: "Settings",
        href: "/app/social-media/settings",
        icon: Settings,
        also: ["/app/social-media/connect-accounts", "/app/social-media/business-profile"],
      },
    ],
  },
  {
    id: "report",
    label: "Report",
    icon: Video,
    items: [
      {
        id: "ai-video",
        label: "AI Video Report",
        href: "/app/ai-video",
        icon: Video,
      },
    ],
  },
  {
    id: "history",
    label: "History",
    icon: History,
    items: [
      {
        id: "history-logs",
        label: "Optimization Center",
        href: "/app/history-logs",
        icon: History,
      },
      {
        id: "audit-analytics",
        label: "Audit Analytics",
        href: "/app/analytics",
        icon: BarChart3,
      },
      {
        id: "audit-comparison",
        label: "Audit Comparison",
        href: "/app/comparison",
        icon: BarChart3,
      },
    ],
  },
]

export const bottomNavItems = [
  {
    id: "settings",
    label: "Settings",
    href: "/app/settings",
    icon: Settings,
  },
  {
    id: "notifications",
    label: "Notifications",
    href: "/notifications",
    icon: Bell,
  },
]

/**
 * What the sidebar renders below the primary links, in order: each entry is a
 * top-level collapsible group holding its sections. The `navGroups` come
 * first (SEO), then every visible ungrouped section as a group of its own
 * (its own label becomes the group's, so the section inside has none).
 *
 * @returns {{ id: string, label: string, icon: import("react").ComponentType, sections: typeof sidebarSections }[]}
 */
export function getSidebarGroups() {
  const visible = sidebarSections.filter((s) => !s.hidden)
  const grouped = navGroups.map((g) => ({
    id: g.id,
    label: g.label,
    icon: g.icon,
    sections: g.sectionIds.map((id) => visible.find((s) => s.id === id)).filter(Boolean),
  }))
  const standalone = visible
    .filter((s) => !s.group)
    .map((s) => ({ id: s.id, label: s.label, icon: s.icon, sections: [{ ...s, label: null, ariaLabel: s.label }] }))
  return [...grouped, ...standalone]
}

/** Primary links that are not hidden. */
export function getPrimaryNavItems() {
  return primaryNavItems.filter((i) => !i.hidden)
}
