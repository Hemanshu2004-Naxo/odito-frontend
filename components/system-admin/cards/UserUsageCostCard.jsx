"use client"

import { useMemo, useState } from "react"
import { Bot, Search, DollarSign } from "lucide-react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { useAiUsageSummary } from "@/hooks/system-admin/aiUsage"
import { formatUsd, formatTokens, rangeParams } from "@/lib/system-admin/aiUsageFormat"
import { purposeLabel } from "@/components/system-admin/filters/AiUsageCallFilters"

const PRESETS = [
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
  { value: "90d", label: "90d" },
]

function Figure({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border/50 p-4">
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold tabular-nums text-foreground">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  )
}

/**
 * What this user cost Odito: Claude (tokens x model price) + DataForSEO (the cost DataForSEO reported per request), from the central
 * usage log. Background work on the user's projects is included (charged to the project owner). Only calls since tracking began.
 */
export function UserUsageCostCard({ userId }) {
  const [preset, setPreset] = useState("30d")
  const params = useMemo(() => ({ ...rangeParams(preset), userId }), [preset, userId])
  const q = useAiUsageSummary(params, { enabled: !!userId })
  const s = q.data?.data
  const topPurposes = (s?.byPurpose || []).filter((p) => p.cost > 0 || p.calls > 0).slice(0, 6)

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-lg">Usage cost</CardTitle>
          <p className="text-sm text-muted-foreground">What this user cost us in Claude and DataForSEO calls (tracked calls only).</p>
        </div>
        <SegmentedControl label="Usage cost range" options={PRESETS} value={preset} onChange={setPreset} size="sm" />
      </CardHeader>
      <CardContent className="space-y-4">
        {q.isError && !q.isLoading ? (
          <div className="flex items-center justify-between rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
            <span className="text-foreground">Couldn&apos;t load usage cost. {q.error?.message || ""}</span>
            <button type="button" onClick={() => q.refetch()} className="font-medium text-foreground underline-offset-2 hover:underline">Try again</button>
          </div>
        ) : q.isLoading || !s ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : s.calls === 0 ? (
          <p className="rounded-lg border border-border/50 p-6 text-center text-sm text-muted-foreground">No Claude or DataForSEO calls for this user in the last {preset.replace("d", " days")}.</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Figure icon={DollarSign} tone="text-emerald-600" label="Total cost" value={formatUsd(s.totalCost)} sub={`${s.calls.toLocaleString("en-US")} calls`} />
              <Figure
                icon={Bot}
                tone="text-violet-600"
                label="Claude"
                value={formatUsd(s.aiCost)}
                sub={`${(s.aiCalls ?? 0).toLocaleString("en-US")} calls · ${formatTokens(s.tokens)} tokens · ${s.queries} agent ${s.queries === 1 ? "query" : "queries"}`}
              />
              <Figure
                icon={Search}
                tone="text-blue-600"
                label="DataForSEO"
                value={formatUsd(s.dataforseoCost ?? 0)}
                sub={`${(s.dataforseoCalls ?? 0).toLocaleString("en-US")} requests`}
              />
            </div>
            {s.unpricedCalls > 0 && (
              <p className="text-xs text-muted-foreground">{s.unpricedCalls} Claude {s.unpricedCalls === 1 ? "call has" : "calls have"} no price set yet, so the Claude cost is a lower bound.</p>
            )}
            {topPurposes.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">Where it went</p>
                <ul className="divide-y divide-border/50 rounded-lg border border-border/50">
                  {topPurposes.map((p) => (
                    <li key={p.purpose || "unknown"} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                      <span className="min-w-0 truncate font-mono text-xs" title={p.purpose || undefined}>{purposeLabel(p.purpose)}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {p.calls.toLocaleString("en-US")} · <span className="font-medium text-foreground">{formatUsd(p.cost)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
