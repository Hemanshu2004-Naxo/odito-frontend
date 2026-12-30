"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Tables from the odito.ai design reference.
 * Default = a section table: #FAFAFC header row, 11px / 800 uppercase labels,
 * 13px rows split by 1px lines, 18px side padding.
 * `dense` = the compact in-card table (no header tint, 4px side padding,
 * 11px row padding, lighter #F0F1F5 row lines).
 *
 * @param {React.ComponentProps<"table"> & { dense?: boolean }} props
 */
function Table({
  className,
  dense = false,
  ...props
}) {
  return (
    <div data-slot="table-container" data-dense={dense ? "" : undefined} className="group/table relative w-full overflow-x-auto">
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-[13px] text-foreground", className)}
        {...props} />
    </div>
  );
}

function TableHeader({
  className,
  ...props
}) {
  return (
    <thead
      data-slot="table-header"
      className={cn("bg-surface-subtle group-data-[dense]/table:bg-transparent [&_tr]:border-b [&_tr]:border-line [&_tr:hover]:bg-transparent", className)}
      {...props} />
  );
}

function TableBody({
  className,
  ...props
}) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props} />
  );
}

function TableFooter({
  className,
  ...props
}) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("bg-surface-subtle border-t border-line font-bold [&>tr]:last:border-b-0", className)}
      {...props} />
  );
}

function TableRow({
  className,
  ...props
}) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "hover:bg-row-hover data-[state=selected]:bg-nav-hover border-b border-line group-data-[dense]/table:border-line-row transition-colors duration-150",
        className
      )}
      {...props} />
  );
}

function TableHead({
  className,
  ...props
}) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "text-text-faint h-auto px-[9px] py-2.5 first:pl-[18px] last:pr-[18px] text-left align-middle text-[11px] font-extrabold uppercase tracking-[0.05em] whitespace-nowrap group-data-[dense]/table:font-bold group-data-[dense]/table:py-2 group-data-[dense]/table:first:pl-1 group-data-[dense]/table:last:pr-1 [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props} />
  );
}

function TableCell({
  className,
  ...props
}) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "px-[9px] py-3 first:pl-[18px] last:pr-[18px] align-middle whitespace-nowrap group-data-[dense]/table:py-[11px] group-data-[dense]/table:first:pl-1 group-data-[dense]/table:last:pr-1 [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props} />
  );
}

function TableCaption({
  className,
  ...props
}) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("text-muted-foreground mt-4 text-sm", className)}
      {...props} />
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
