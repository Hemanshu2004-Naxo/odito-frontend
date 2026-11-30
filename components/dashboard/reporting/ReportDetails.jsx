"use client"

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import ChangesPanel from "../history/ChangesPanel"
import DatasetFreshness from "../history/DatasetFreshness"
import KeywordLookup from "../history/KeywordLookup"
import { KeyedSnapshotDeltas } from "../history/SnapshotDeltas"

/**
 * On demand: how fresh each saved dataset of the report is, and what changed between saved scans (new / lost keywords, links, domains). Loads
 * nothing until it is opened; every request it makes reads MongoDB.
 */
export default function ReportDetails({ projectId, route, open, onOpenChange }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:w-[560px] sm:max-w-[560px]" data-testid="report-details">
        {open ? (
          <div className="flex flex-col gap-4">
            <SheetHeader>
              <SheetTitle>Saved data</SheetTitle>
              <SheetDescription>When each part of this report was collected. The report always shows the last saved results.</SheetDescription>
            </SheetHeader>
            <DatasetFreshness projectId={projectId} page={route.page} />
            {route.note ? <p className="m-0 text-xs text-muted-foreground" role="note">{route.note}</p> : null}
            {route.panels.map((panel, i) => {
              const key = `${panel.type}-${panel.dataset ?? panel.part ?? i}`
              if (panel.type === "changes") return <ChangesPanel key={key} projectId={projectId} spec={panel} />
              if (panel.type === "keyed-snapshot") return <KeyedSnapshotDeltas key={key} projectId={projectId} spec={panel} />
              if (panel.type === "keyword-lookup") return <KeywordLookup key={key} projectId={projectId} />
              return null
            })}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
