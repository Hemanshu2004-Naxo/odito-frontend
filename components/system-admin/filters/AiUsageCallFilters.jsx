"use client"

import { X } from "lucide-react"
import { SegmentedControl } from "@/components/ui/segmented-control"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"

export const TYPE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "ai", label: "Claude" },
  { value: "dataforseo", label: "DataForSEO" },
]

const STATUS_OPTIONS = [
  { value: "all", label: "Any status" },
  { value: "ok", label: "Succeeded" },
  { value: "error", label: "Failed" },
]

/** "dataforseo:backlinks/summary/live" -> "DataForSEO · backlinks/summary/live"; Claude purposes stay as they are. */
export function purposeLabel(purpose) {
  if (!purpose) return "—"
  return purpose.startsWith("dataforseo:") ? `DataForSEO · ${purpose.slice("dataforseo:".length)}` : purpose
}

const hostOf = (url) => {
  if (!url) return null
  try { return new URL(url).hostname.replace(/^www\./, "") } catch { return url }
}

function FilterSelect({ label, value, options, onChange, className = "w-full sm:w-48" }) {
  return (
    <Select value={value || "all"} onValueChange={(v) => onChange(v === "all" ? "" : v)}>
      <SelectTrigger className={className} aria-label={label}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Claude / DataForSEO / both: narrows the KPIs, the model table, the chart, the users and the calls. */
export function AiUsageTypeFilter({ value, onChange }) {
  return <SegmentedControl label="Usage type" options={TYPE_OPTIONS} value={value} onChange={onChange} size="sm" />
}

/**
 * Filters for the calls list. The options come from the API (what has rows in the range), never a hardcoded list;
 * purposes / models are narrowed to the page-level type (Claude or DataForSEO) when one is picked.
 */
export function AiUsageCallFilters({ filters, onChange, options, type, userLabel, onClearUser }) {
  const models = (options?.models || []).filter((m) => (type === "ai" ? m.model !== "dataforseo" : type === "dataforseo" ? m.model === "dataforseo" : true))
  const purposes = (options?.purposes || []).filter((p) => (type === "all" ? true : p.type === type))
  const projects = options?.projects || []
  const hasAny = filters.model || filters.purpose || filters.projectId || filters.status

  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterSelect
        label="Model"
        value={filters.model}
        options={[{ value: "all", label: "All models" }, ...models.map((m) => ({ value: m.model, label: m.model === "dataforseo" ? "DataForSEO" : m.model }))]}
        onChange={(v) => onChange("model", v)}
      />
      <FilterSelect
        label="Purpose / endpoint"
        className="w-full sm:w-72"
        value={filters.purpose}
        options={[{ value: "all", label: "All purposes / endpoints" }, ...purposes.map((p) => ({ value: p.purpose, label: purposeLabel(p.purpose) }))]}
        onChange={(v) => onChange("purpose", v)}
      />
      <FilterSelect
        label="Project"
        value={filters.projectId}
        options={[{ value: "all", label: "All projects" }, ...projects.map((p) => ({ value: p.projectId, label: hostOf(p.project) || p.projectId }))]}
        onChange={(v) => onChange("projectId", v)}
      />
      <FilterSelect label="Status" value={filters.status} options={STATUS_OPTIONS} onChange={(v) => onChange("status", v)} className="w-full sm:w-36" />
      {userLabel && (
        <button
          type="button"
          onClick={onClearUser}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-foreground hover:bg-muted/70"
          aria-label={`Clear user filter ${userLabel}`}
        >
          User: {userLabel}
          <X className="h-3 w-3" />
        </button>
      )}
      {hasAny && (
        <button
          type="button"
          onClick={() => onChange("__reset__")}
          className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
