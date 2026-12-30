"use client"

import { useId, useState } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { SidebarSection } from "./SidebarSection"

/**
 * A top-level collapsible sidebar group from the odito.ai design reference
 * (the "SEO" row): a 42px button (18px icon, 14px / 600 label, chevron
 * that turns 180° when open) over its sections. Labelled sections (SEO) each
 * draw their own heading and rule; an unlabelled one (Social Media) sits in a
 * column indented 21px with a 1.5px rule down the left.
 *
 * Open by default. `invisible` on the closed panel keeps its links out of
 * the tab order; grid-rows 0fr→1fr animates height without measuring.
 *
 * @param {{ group: { id: string, label: string, icon: React.ComponentType<any>, sections: any[] }, defaultOpen?: boolean }} props
 */
export function SidebarNavGroup({ group, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  const Icon = group.icon
  const hasHeadings = group.sections.some((s) => s.label)

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className={cn(
          "flex h-[42px] w-full items-center gap-3 rounded-control border-0 bg-transparent px-3 text-left text-[14px] font-semibold text-sidebar-foreground",
          "transition-colors duration-200 hover:bg-sidebar-hover hover:text-sidebar-hover-foreground",
          "outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/40"
        )}
      >
        <Icon className="size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
        <span className="flex-1 truncate">{group.label}</span>
        <ChevronDown
          className={cn("size-4 shrink-0 text-sidebar-icon transition-transform duration-250", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      <div
        className={cn(
          "grid transition-[grid-template-rows,visibility] duration-200 ease-out motion-reduce:transition-none",
          open ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"
        )}
      >
        <div id={panelId} className="min-h-0 overflow-hidden">
          <div
            className={cn(
              "mt-0.5 mb-1.5 ml-[21px] flex flex-col gap-px",
              !hasHeadings && "border-l-[1.5px] border-sidebar-rule pl-3"
            )}
          >
            {group.sections.map((section) => (
              <SidebarSection key={section.id} section={section} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
