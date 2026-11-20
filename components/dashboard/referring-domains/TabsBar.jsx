"use client"

import { cn } from "@/lib/utils"
import { formatExact } from "../domain-overview/format"
import { TABS, TOXIC_TAB_HINT } from "./constants"

/**
 * The tabs (All / New / Lost / Toxic / Disavowed). A tab's count is shown only once that tab has been loaded for the current filters: the
 * others are never fetched ahead of time, so an unopened tab has no number (not 0).
 */
export default function TabsBar({ tab, counts, onTab }) {
  return (
    <div className="space-y-1.5" data-testid="rd-tabs-bar">
      <div role="tablist" aria-label="Which referring domains" className="flex max-w-full flex-wrap gap-1.5">
        {TABS.map((t) => {
          const count = counts[t.id]
          const selected = tab === t.id
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={selected}
              title={t.hint}
              onClick={() => onTab(t.id)}
              className={cn("flex h-10 items-center gap-2 rounded-[12px] border px-4 text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40", selected ? "border-ink bg-ink text-white" : "border-line bg-card text-ink hover:border-line-hover")}
              data-testid={`rd-tab-${t.id}`}
            >
              {t.label}
              {typeof count === "number" ? <span className={cn("rounded-full px-1.5 text-[11px] font-extrabold tabular-nums", selected ? "bg-white/20" : "bg-track")} data-testid={`rd-tab-${t.id}-count`} title={`${formatExact(count)} referring domains`}>{formatExact(count)}</span> : null}
            </button>
          )
        })}
      </div>
      {tab === "toxic" ? <p className="text-xs text-text-faint" data-testid="rd-toxic-hint">{TOXIC_TAB_HINT}</p> : null}
    </div>
  )
}
