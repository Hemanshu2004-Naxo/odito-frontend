"use client"

import { cn } from "@/lib/utils"
import { formatExact } from "../domain-overview/format"
import { GROUPS, TABS } from "./constants"

/**
 * The tabs (All / New / Lost / Broken / Working) as navy pills, and the Group by control. A tab's count is shown only once that tab has been loaded for
 * the current group and filters: the others are never fetched ahead of time, so an unopened tab has no number (not 0).
 */
export default function TabsBar({ tab, group, counts, onTab, onGroup }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3" data-testid="bl-tabs-bar">
      <div role="tablist" aria-label="Which backlinks" className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const count = counts[t.id]
          const selected = tab === t.id
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              id={`bl-tab-${t.id}`}
              aria-selected={selected}
              onClick={() => onTab(t.id)}
              className={cn(
                "flex h-10 items-center gap-2 rounded-[12px] border px-4 text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
                selected ? "border-ink bg-ink text-white" : "border-line bg-card text-ink hover:border-line-hover",
              )}
              data-testid={`bl-tab-${t.id}`}
            >
              {t.label}
              {typeof count === "number" ? <span className={cn("rounded-full px-1.5 text-[11px] font-extrabold tabular-nums", selected ? "bg-white/20" : "bg-track")} data-testid={`bl-tab-${t.id}-count`} title={`${formatExact(count)} backlinks`}>{formatExact(count)}</span> : null}
            </button>
          )
        })}
      </div>

      <label className="flex items-center gap-2 text-[13px]">
        <span className="font-bold text-text-soft">Group by</span>
        <select
          value={group}
          onChange={(e) => onGroup(e.target.value)}
          className="h-10 rounded-[11px] border border-line bg-card px-3 text-[13px] font-bold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
          data-testid="bl-group"
        >
          {GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
      </label>
    </div>
  )
}
