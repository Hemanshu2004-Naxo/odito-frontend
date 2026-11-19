"use client"

import { useMemo, useState } from "react"
import { ChevronsUpDown, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { useProject } from "@/contexts/ProjectContext"
import { useProjectBrandAsset } from "@/hooks/useDashboardQueries"
import BrandAvatar from "@/components/ui/BrandAvatar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

function getProjectLabel(project) {
  return project?.project_name || project?.name || "Unknown"
}

function getProjectSubtitle(project) {
  const url = project?.main_url || project?.website_url || project?.url
  if (!url) return "Website project"
  try {
    const host = url.replace(/^https?:\/\//i, "").replace(/\/$/, "")
    return host.length > 40 ? `${host.slice(0, 38)}…` : host
  } catch {
    return url
  }
}

/**
 * Single dropdown row - its own component so useProjectBrandAsset (per-
 * project) can be called per-row without violating the rules of hooks (a
 * loop/`.map()` callback can't call hooks directly). `enabled` gates the
 * fetch to only run while the popover is actually open, so closed-sidebar
 * page loads never fetch a logo for every project in the list - only the
 * active project's logo (fetched once, in the parent) is always live.
 */
function ProjectSwitcherRow({ project, isSelected, isOpen, onSelect }) {
  const name = getProjectLabel(project)
  const subtitle = getProjectSubtitle(project)
  const brandAssetQuery = useProjectBrandAsset(project._id, { enabled: isOpen })
  const brandAsset = brandAssetQuery.data?.data

  return (
    <button
      type="button"
      onClick={() => onSelect(project)}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
        "outline-none hover:bg-[color-mix(in_srgb,var(--sidebar-foreground)_6%,transparent)]",
        "focus-visible:ring-2 focus-visible:ring-sidebar-ring/30",
        isSelected &&
        "bg-[color-mix(in_srgb,var(--sidebar-foreground)_8%,transparent)]"
      )}
    >
      <BrandAvatar
        brandAsset={brandAsset}
        name={name}
        size={28}
        rounded="rounded-md"
        className="border border-[color-mix(in_srgb,var(--sidebar-foreground)_12%,transparent)] text-[11px]"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-0">
        <span className="truncate text-[12px] font-semibold leading-snug text-sidebar-foreground">
          {name}
        </span>
        <span className="truncate text-[10px] leading-snug text-sidebar-muted">
          {subtitle}
        </span>
      </div>
    </button>
  )
}

export function WorkspaceSwitcher({ isCollapsed = false }) {
  const { activeProject, projects, setActiveProject } = useProject()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  // Always live (not gated by `open`) - the trigger button showing the
  // active project's logo is visible on every page, popover open or not.
  const activeBrandAssetQuery = useProjectBrandAsset(activeProject?._id, { enabled: !!activeProject?._id })
  const activeBrandAsset = activeBrandAssetQuery.data?.data

  const filteredProjects = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return projects || []
    return (projects || []).filter((project) => {
      const name = getProjectLabel(project).toLowerCase()
      const subtitle = getProjectSubtitle(project).toLowerCase()
      return name.includes(term) || subtitle.includes(term)
    })
  }, [projects, query])

  if (!projects || projects.length === 0) return null

  const projectName = getProjectLabel(activeProject)
  const displayName =
    projectName.length > 24 ? `${projectName.slice(0, 22)}…` : projectName
  const activeSubtitle = getProjectSubtitle(activeProject)

  const handleSelect = (project) => {
    setActiveProject(project)
    setOpen(false)
  }

  const triggerButton = (
    <PopoverTrigger asChild>
      <button
        type="button"
        className={cn(
          // Design reference: the project card under the logo.
          "workspace-switcher-trigger group/ws flex w-full items-center gap-2.5 rounded-lg border border-sidebar-border bg-surface-subtle text-left text-sidebar-foreground outline-none",
          "transition-[border-color,box-shadow] duration-200 hover:border-line-hover",
          "focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/40",
          "data-[state=open]:border-line-hover data-[state=open]:shadow-segment",
          isCollapsed ? "justify-center p-1.5" : "p-2.5"
        )}
        aria-label="Switch project"
        aria-expanded={open}
      >
        <BrandAvatar
          brandAsset={activeBrandAsset}
          name={projectName}
          size={34}
          rounded="rounded-[10px]"
          // Reference: green-tint initial tile (#DCFCE7 / #15803D), no glow.
          className="bg-none bg-good-surface-strong font-extrabold text-good-ink-strong shadow-none"
        />

        {!isCollapsed && (
          <>
            <div className="min-w-0 flex-1 flex flex-col gap-0">
              <span className="truncate text-[14px] font-bold leading-snug text-sidebar-foreground">
                {displayName}
              </span>
              <span className="truncate text-[12px] leading-snug text-sidebar-label">
                {activeSubtitle}
              </span>
            </div>
            <ChevronsUpDown
              className="h-4 w-4 shrink-0 text-sidebar-label transition-colors group-hover/ws:text-sidebar-foreground group-data-[state=open]/ws:text-sidebar-foreground"
              strokeWidth={2}
              aria-hidden
            />
          </>
        )}
      </button>
    </PopoverTrigger>
  )

  return (
    <div className={cn("shrink-0", isCollapsed && "px-2.5")}>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setQuery("")
        }}
      >
        {isCollapsed ? (
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>{triggerButton}</TooltipTrigger>
            <TooltipContent side="right" sideOffset={8} className="bg-popover text-popover-foreground text-xs font-medium border border-border">
              {displayName}
            </TooltipContent>
          </Tooltip>
        ) : (
          triggerButton
        )}

        <PopoverContent
          align="start"
          side={isCollapsed ? "right" : "bottom"}
          sideOffset={6}
          collisionPadding={12}
          className={cn(
            "z-[200] w-[min(340px,calc(100vw-2rem))] rounded-lg border !p-1",
            "border-border",
            "bg-popover text-popover-foreground shadow-[0_8px_28px_rgba(0,0,0,0.15)]"
          )}
        >
          <div className="relative mb-1 px-1 pt-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sidebar-muted"
              strokeWidth={2}
              aria-hidden
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects…"
              autoFocus
              className={cn(
                "h-8 w-full rounded-md border bg-transparent pl-8 pr-2 text-[12px] text-sidebar-foreground outline-none",
                "border-[color-mix(in_srgb,var(--sidebar-foreground)_14%,transparent)]",
                "placeholder:text-sidebar-muted",
                "focus-visible:border-[color-mix(in_srgb,var(--sidebar-ring)_55%,transparent)] focus-visible:ring-2 focus-visible:ring-sidebar-ring/30"
              )}
            />
          </div>

          <div className="flex max-h-65 flex-col gap-px overflow-y-auto scrollbar-hidden">
            {filteredProjects.length === 0 && (
              <div className="px-2 py-3 text-center text-[12px] text-sidebar-muted">
                No projects found
              </div>
            )}
            {filteredProjects.map((project) => (
              <ProjectSwitcherRow
                key={project._id}
                project={project}
                isSelected={activeProject?._id === project._id}
                isOpen={open}
                onSelect={handleSelect}
              />
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
