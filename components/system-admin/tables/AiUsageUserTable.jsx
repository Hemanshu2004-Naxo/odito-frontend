"use client"

import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react"
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { formatUsd, formatTokens } from "@/lib/system-admin/aiUsageFormat"

const COLUMNS = [
  { key: "email", label: "User" },
  { key: "queries", label: "Queries", numeric: true },
  { key: "calls", label: "Calls", numeric: true },
  { key: "tokens", label: "Tokens", numeric: true },
  { key: "cost", label: "Cost", numeric: true },
  { key: null, label: "Top model" },
  { key: "lastUsed", label: "Last used" },
]

function formatDate(value) {
  if (!value) return "—"
  return new Date(value).toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

function SortHeader({ col, sort, dir, onSort }) {
  if (!col.key) return <TableHead>{col.label}</TableHead>
  const active = sort === col.key
  const Icon = !active ? ChevronsUpDown : dir === "asc" ? ArrowUp : ArrowDown
  return (
    <TableHead className={col.numeric ? "text-right" : undefined} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(col.key)}
        className={cn("inline-flex items-center gap-1 hover:text-foreground", active && "text-foreground")}
      >
        {col.label}
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </TableHead>
  )
}

/** Per-user AI usage. Sortable headers; a row opens that user's runs. */
export function AiUsageUserTable({ users, sort, dir, onSort, selectedUserId, onSelect }) {
  return (
    <div className="rounded-xl border border-border/50 overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            {COLUMNS.map((col) => <SortHeader key={col.label} col={col} sort={sort} dir={dir} onSort={onSort} />)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((u) => {
            const key = u.userId || "none"
            const selected = selectedUserId === key
            return (
              <TableRow
                key={key}
                onClick={() => onSelect(key)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(key) } }}
                tabIndex={0}
                aria-selected={selected}
                className={cn("cursor-pointer", selected && "bg-muted")}
              >
                <TableCell className="max-w-56">
                  {u.userId ? (
                    <div className="truncate">
                      <span className="font-medium text-foreground">{u.name || u.email || "Unknown user"}</span>
                      {u.name && u.email && <span className="block truncate text-xs text-muted-foreground">{u.email}</span>}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">Background / no user</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">{u.queries.toLocaleString("en-US")}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">{u.calls.toLocaleString("en-US")}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">{formatTokens(u.tokens)}</TableCell>
                <TableCell className="text-right tabular-nums font-medium">{formatUsd(u.cost)}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{u.topModel || "—"}</TableCell>
                <TableCell className="text-muted-foreground">{formatDate(u.lastUsed)}</TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
