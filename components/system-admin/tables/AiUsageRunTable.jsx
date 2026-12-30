"use client"

import { useState } from "react"
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { formatUsd, formatTokens } from "@/lib/system-admin/aiUsageFormat"

const COLUMNS = ["Time", "Query", "Project", "Model", "Steps", "Calls", "Tokens", "Cost", "Status"]

export const RUN_STATUS_VARIANT = {
  queued: "outline",
  running: "info",
  completed: "success",
  limit_reached: "warning",
  blocked: "warning",
  interrupted: "warning",
  cancelled: "outline",
  failed: "critical",
}

function formatDate(value) {
  if (!value) return "—"
  return new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

const hostOf = (url) => {
  if (!url) return null
  try { return new URL(url).hostname.replace(/^www\./, "") } catch { return url }
}

/** The query text, cut to one line; hover shows the whole text, click expands it in place. */
function QueryCell({ text }) {
  const [open, setOpen] = useState(false)
  if (!text) return <span className="text-muted-foreground">—</span>
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setOpen((v) => !v) }}
          aria-expanded={open}
          className={open ? "text-left whitespace-pre-wrap break-words" : "block max-w-72 truncate text-left"}
        >
          {text}
        </button>
      </TooltipTrigger>
      {!open && <TooltipContent className="max-w-md whitespace-pre-wrap">{text}</TooltipContent>}
    </Tooltip>
  )
}

/** One user's agent runs that made Claude calls in the range. A row opens the per-call breakdown. */
export function AiUsageRunTable({ runs, onOpen }) {
  return (
    <div className="rounded-xl border border-border/50 overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            {COLUMNS.map((col) => (
              <TableHead key={col} className={["Steps", "Calls", "Tokens", "Cost"].includes(col) ? "text-right" : undefined}>{col}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {runs.map((r) => (
            <TableRow
              key={r.runId}
              onClick={() => onOpen(r.runId)}
              onKeyDown={(e) => { if (e.key === "Enter") onOpen(r.runId) }}
              tabIndex={0}
              className="cursor-pointer align-top"
            >
              <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(r.createdAt)}</TableCell>
              <TableCell className="max-w-80"><QueryCell text={r.query} /></TableCell>
              <TableCell className="max-w-40 truncate text-muted-foreground">{hostOf(r.project?.domain) || r.project?.name || "—"}</TableCell>
              <TableCell className="font-mono text-xs text-muted-foreground">{r.model || "—"}</TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">{r.steps ?? "—"}</TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">{r.calls}</TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">{formatTokens(r.tokens)}</TableCell>
              <TableCell className="text-right tabular-nums font-medium">{formatUsd(r.cost)}</TableCell>
              <TableCell>
                {r.status ? (
                  <Badge variant={RUN_STATUS_VARIANT[r.status] || "secondary"} className="capitalize">{r.status.replace(/_/g, " ")}</Badge>
                ) : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
