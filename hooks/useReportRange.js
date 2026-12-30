"use client"

import { useSyncExternalStore } from "react"
import { DEFAULT_REPORT_RANGE, isReportRange } from "@/lib/reporting/ranges"

/**
 * The date range selected on the reports. One choice for all of them: it stays while you move between reports and over a reload, in this tab.
 * It only selects what is READ from saved data; changing it never collects anything.
 */
const STORAGE_KEY = "odito-report-range"
const listeners = new Set()
let current = null

const read = () => {
  if (current) return current
  try {
    const saved = window.sessionStorage.getItem(STORAGE_KEY)
    current = isReportRange(saved) ? saved : DEFAULT_REPORT_RANGE
  } catch { current = DEFAULT_REPORT_RANGE }
  return current
}
const subscribe = (cb) => { listeners.add(cb); return () => listeners.delete(cb) }
const serverRange = () => DEFAULT_REPORT_RANGE

export function setReportRange(next) {
  if (!isReportRange(next) || next === read()) return
  current = next
  try { window.sessionStorage.setItem(STORAGE_KEY, next) } catch { /* the choice just does not survive a reload */ }
  listeners.forEach((cb) => cb())
}

/** Test helper. */
export function __resetReportRangeForTests() {
  current = null
  try { window.sessionStorage.removeItem(STORAGE_KEY) } catch { /* nothing stored */ }
  listeners.forEach((cb) => cb())
}

/** @returns {[string, (range: string) => void]} */
export function useReportRange() {
  return [useSyncExternalStore(subscribe, read, serverRange), setReportRange]
}
