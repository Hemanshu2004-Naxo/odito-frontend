"use client"

import { X } from "lucide-react"

/** The applied filters as removable chips, and "Clear all". Renders nothing when no filter narrows the list. */
export default function ActiveFilters({ chips, onRemove, onClearAll }) {
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Applied filters" data-testid="ok-active-filters">
      {chips.map((c) => (
        <span key={c.id} className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-card py-0.5 pl-3 pr-1 text-[12px] font-bold" data-testid="ok-chip">
          <span className="truncate">{c.label}</span>
          <button
            type="button"
            onClick={() => onRemove(c)}
            aria-label={`Remove filter: ${c.label}`}
            className="grid size-6 shrink-0 place-items-center rounded-full text-text-faint hover:bg-track hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      ))}
      <button type="button" onClick={onClearAll} className="rounded px-1 text-[12px] font-bold text-indigo underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40" data-testid="ok-clear-all">
        Clear all
      </button>
    </div>
  )
}
