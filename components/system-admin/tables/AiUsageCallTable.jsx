"use client"

import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { formatUsd, formatTokens } from "@/lib/system-admin/aiUsageFormat"

const COLUMNS = ["Time", "Type", "User", "Project", "Purpose / endpoint", "Model", "Tokens", "Cost", "Status"]
const RIGHT = new Set(["Tokens", "Cost"])

function formatDate(value) {
  if (!value) return "—"
  return new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })
}

const hostOf = (url) => {
  if (!url) return null
  try { return new URL(url).hostname.replace(/^www\./, "") } catch { return url }
}

function UserCell({ c }) {
  if (!c.userId) return <span className="text-muted-foreground">Background</span>
  const label = c.userName || c.userEmail || c.userId
  return (
    <div className="flex flex-col">
      <span className="truncate text-foreground">{label}</span>
      {c.userFromProject && <span className="text-xs text-muted-foreground">project owner (background)</span>}
    </div>
  )
}

/**
 * Individual Claude and DataForSEO calls, newest first. A Claude call that belongs to an agent query opens that query's
 * per-call breakdown; DataForSEO rows have no tokens (their cost is what DataForSEO reported for the request).
 */
export function AiUsageCallTable({ calls, onOpenRun }) {
  return (
    <div className="rounded-xl border border-border/50 overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            {COLUMNS.map((col) => (
              <TableHead key={col} className={RIGHT.has(col) ? "text-right" : undefined}>{col}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {calls.map((c) => {
            const dfs = c.type === "dataforseo"
            const tokens = c.inputTokens + c.outputTokens + c.cacheReadTokens + c.cacheWriteTokens
            const openable = !!c.runId && !!onOpenRun
            return (
              <TableRow
                key={c.id}
                onClick={openable ? () => onOpenRun(c.runId) : undefined}
                onKeyDown={openable ? (e) => { if (e.key === "Enter") onOpenRun(c.runId) } : undefined}
                tabIndex={openable ? 0 : undefined}
                className={openable ? "cursor-pointer" : undefined}
              >
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(c.createdAt)}</TableCell>
                <TableCell>
                  <Badge variant={dfs ? "info" : "secondary"}>{dfs ? "DataForSEO" : "Claude"}</Badge>
                </TableCell>
                <TableCell className="max-w-44"><UserCell c={c} /></TableCell>
                <TableCell className="max-w-40 truncate text-muted-foreground">{hostOf(c.project) || "—"}</TableCell>
                <TableCell className="max-w-72 truncate font-mono text-xs" title={c.purpose || undefined}>
                  {dfs ? c.endpoint : c.purpose}
                  {!dfs && c.step != null && <span className="text-muted-foreground"> · step {c.step}</span>}
                  {c.attempt > 1 && <span className="text-muted-foreground"> · attempt {c.attempt}</span>}
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{dfs ? "—" : c.model || "—"}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {dfs ? "—" : (
                    <Tooltip>
                      <TooltipTrigger asChild><span>{formatTokens(tokens)}</span></TooltipTrigger>
                      <TooltipContent>
                        in {formatTokens(c.inputTokens)} · out {formatTokens(c.outputTokens)} · cache read {formatTokens(c.cacheReadTokens)} · cache write {formatTokens(c.cacheWriteTokens)}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums font-medium">{c.costUsd == null ? <span className="text-muted-foreground">—</span> : formatUsd(c.costUsd)}</TableCell>
                <TableCell>
                  {c.error ? <Badge variant="critical" className="font-mono">{c.error}</Badge> : <Badge variant="success">OK</Badge>}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
