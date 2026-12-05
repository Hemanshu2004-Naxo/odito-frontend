"use client"

import { useState } from "react"
import { useSnapshotComparison } from "@/hooks/useDatasetHistory"
import { EmptyNote, SectionError, Skel } from "../domain-overview/SectionState"
import { describeSectionError } from "@/lib/describeSectionError"
import { compareKeyedRows, formatDay, formatNumber } from "@/lib/history/compare"
import { ChangeList, DeltaCell, NotEnoughHistory, PeriodSelect, Tile } from "./parts"

/**
 * Before / now for a stored LIST snapshot (competitors, anchors): which rows are new or gone and how a metric moved for the rest.
 * Computed here from the two stored snapshots (pure, lib/history/compare.js); a list that was capped on either side is flagged.
 */
export function KeyedSnapshotDeltas({ projectId, spec, enabled = true }) {
  const [period, setPeriod] = useState("previous")
  const [active, setActive] = useState("added")
  const q = useSnapshotComparison(projectId, { datasetType: spec.datasetType, part: spec.part, period }, enabled)
  const { latest, previous } = q.data?.data ?? {}

  let body
  if (q.isLoading) body = <Skel className="h-28 w-full" />
  else if (q.isError) body = <SectionError message={describeSectionError(q.error)} code={q.error?.code} onRetry={() => q.refetch()} />
  else if (!latest) body = <EmptyNote>{spec.emptyMessage}</EmptyNote>
  else if (!previous) body = <NotEnoughHistory latestAt={formatDay(latest.capturedAt)} note={period === "previous" ? undefined : `No stored snapshot is ${period === "week" ? "a week" : "a month"} old yet.`} />
  else {
    const now = latest.data?.items ?? []
    const before = previous.data?.items ?? []
    const { added, removed, changed } = compareKeyedRows(now, before, { key: spec.key, metrics: spec.metrics })
    const top = spec.metrics[0]
    const movers = [...changed].sort((a, b) => Math.abs(b.deltas[top.id].abs ?? 0) - Math.abs(a.deltas[top.id].abs ?? 0)).slice(0, 25)
    const lists = {
      added: { label: spec.addedLabel, count: added.length, rows: added.slice(0, 25).map((r) => ({ label: spec.labelOf(r), value: top.get(r) })) },
      removed: { label: spec.removedLabel, count: removed.length, rows: removed.slice(0, 25).map((r) => ({ label: spec.labelOf(r), value: top.get(r) })) },
      changed: { label: `Changed ${top.label.toLowerCase()}`, count: changed.length, rows: movers.map((c) => ({ label: spec.labelOf(c.row), value: top.get(c.row), delta: c.deltas[top.id] })) },
    }
    const list = lists[active]
    body = (
      <>
        <p className="mb-2 text-xs text-muted-foreground" data-testid="snapshot-range">
          {formatDay(previous.capturedAt)} ({formatNumber(before.length)} listed) → {formatDay(latest.capturedAt)} ({formatNumber(now.length)} listed). Only the rows each snapshot listed are compared.
        </p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(lists).map(([id, l]) => <Tile key={id} label={l.label} value={l.count} active={id === active} onClick={() => setActive(id)} />)}
        </div>
        <ChangeList
          title={list.label}
          rows={list.rows}
          count={list.count}
          empty="None."
          columns={[
            { id: "row", label: spec.rowLabel, render: (r) => r.label, title: (r) => r.label },
            { id: "value", label: top.label, render: (r) => formatNumber(r.value, { digits: top.digits }) },
            ...(active === "changed" ? [{ id: "delta", label: "Change", render: (r) => <DeltaCell delta={r.delta} digits={top.digits} /> }] : []),
          ]}
        />
      </>
    )
  }

  return (
    <section aria-label={spec.title} className="rounded-lg border border-border bg-card p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{spec.title}</h3>
        <PeriodSelect value={period} onChange={setPeriod} />
      </div>
      <div className={q.isFetching && !q.isLoading ? "opacity-70 transition-opacity" : undefined}>{body}</div>
    </section>
  )
}
