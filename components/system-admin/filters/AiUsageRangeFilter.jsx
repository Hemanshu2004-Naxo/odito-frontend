"use client"

import { SegmentedControl } from "@/components/ui/segmented-control"
import { Input } from "@/components/ui/input"

const PRESETS = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
  { value: "custom", label: "Custom" },
]

/** Today / 7d / 30d / Custom (from-to dates, inclusive, at most 90 days — checked by the page and the API). */
export function AiUsageRangeFilter({ preset, custom, onPresetChange, onCustomChange, error }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <SegmentedControl label="Date range" options={PRESETS} value={preset} onChange={onPresetChange} size="sm" />
      {preset === "custom" && (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            aria-label="From date"
            value={custom.from || ""}
            onChange={(e) => onCustomChange({ ...custom, from: e.target.value })}
            className="w-40"
          />
          <span className="text-sm text-muted-foreground">to</span>
          <Input
            type="date"
            aria-label="To date"
            value={custom.to || ""}
            onChange={(e) => onCustomChange({ ...custom, to: e.target.value })}
            className="w-40"
          />
          {error && <span className="text-sm text-destructive" role="alert">{error}</span>}
        </div>
      )}
    </div>
  )
}
