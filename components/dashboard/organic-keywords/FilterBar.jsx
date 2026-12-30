"use client"

import { useEffect, useRef, useState } from "react"
import { Search, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { cn } from "@/lib/utils"
import { formatCompact, formatExact } from "../domain-overview/format"
import { BRAND_OPTIONS, GROUP_OPTIONS, INTENTS, MAX_TEXT_LENGTH, MOVEMENT_OPTIONS, POSITION_OPTIONS, SEARCH_DEBOUNCE_MS } from "./constants"

/**
 * The filter controls. Typing is held in a local draft and only reaches the page state (and so the request) when it settles:
 *  - text fields (search, exclude, URL): 400 ms after the last keystroke, or at once on Enter / leaving the field;
 *  - range fields (volume, KD): only on leaving the field or Enter — "1", "10", "100" never become three requests;
 *  - chips and intent pills: at once (one click is one decision).
 * Design reference toolbar: Movement pills, Group by and the keyword search sit in one row; every other filter (position ranges,
 * exclude, ranking URL, brand, intent, volume, KD) lives in a "More filters" drawer.
 */

export function useDraft(value, commit, debounceMs = 0) {
  const [draft, setDraft] = useState(value)
  const seen = useRef(value)
  const latest = useRef(value)
  const timer = useRef(null)
  latest.current = value
  // The committed value changed from outside (Clear all, a removed chip): the field follows it.
  if (seen.current !== value) { seen.current = value; setDraft(value) }
  useEffect(() => () => clearTimeout(timer.current), [])

  const flush = (v) => {
    clearTimeout(timer.current)
    if (v !== latest.current) commit(v)
  }
  return {
    value: draft,
    onChange: (e) => {
      const v = e.target.value
      setDraft(v)
      if (debounceMs) {
        clearTimeout(timer.current)
        timer.current = setTimeout(() => { if (v !== latest.current) commit(v) }, debounceMs)
      }
    },
    onBlur: () => flush(draft),
    onKeyDown: (e) => { if (e.key === "Enter") { e.preventDefault(); flush(draft) } },
  }
}

export function TextFilter({ id, label, placeholder, value, onCommit, icon }) {
  const props = useDraft(value, onCommit, SEARCH_DEBOUNCE_MS)
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-[12px] font-bold text-text-soft">{label}</label>
      <div className="relative">
        {icon ? <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-faint" aria-hidden /> : null}
        <Input id={id} type="text" placeholder={placeholder} maxLength={MAX_TEXT_LENGTH} autoComplete="off" className={cn("h-10", icon && "pl-9")} {...props} />
      </div>
    </div>
  )
}

export function NumberInput({ id, label, placeholder, value, onCommit, invalid }) {
  const props = useDraft(value, onCommit)
  return <Input id={id} aria-label={label} placeholder={placeholder} inputMode="numeric" autoComplete="off" maxLength={11} aria-invalid={invalid || undefined} className="h-10 min-w-0" {...props} />
}

function RangeFilter({ idPrefix, label, minValue, maxValue, onMin, onMax, error }) {
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-[12px] font-bold text-text-soft">{label}</span>
      <div className="flex items-center gap-2">
        <NumberInput id={`${idPrefix}-min`} label={`Minimum ${label}`} placeholder="Min" value={minValue} onCommit={onMin} invalid={Boolean(error)} />
        <span className="text-text-faint" aria-hidden>–</span>
        <NumberInput id={`${idPrefix}-max`} label={`Maximum ${label}`} placeholder="Max" value={maxValue} onCommit={onMax} invalid={Boolean(error)} />
      </div>
      {error ? <p role="alert" className="mt-1 text-[12px] font-bold text-poor-ink">{error}</p> : null}
    </div>
  )
}

export function Chips({ label, options, value, onSelect, testId }) {
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-[12px] font-bold text-text-soft" id={`${testId}-label`}>{label}</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={`${testId}-label`} data-testid={testId}>
        {options.map((o) => {
          const active = value === o.value
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(o.value)}
              className={cn(
                "h-8 rounded-full border-[1.5px] px-3 text-[12px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
                active ? "border-ink bg-ink text-white" : "border-line bg-card text-foreground hover:border-line-hover",
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function IntentPills({ selected, onToggle }) {
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-[12px] font-bold text-text-soft" id="ok-intent-label">Intent</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="ok-intent-label" data-testid="ok-filter-intent">
        {INTENTS.map((i) => {
          const active = selected.includes(i.value)
          return (
            <button
              key={i.value}
              type="button"
              aria-pressed={active}
              title={i.hint}
              onClick={() => onToggle(i.value)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] pl-1.5 pr-3 text-[12px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
                active ? "border-ink bg-ink text-white" : "border-line bg-card text-foreground hover:border-line-hover",
              )}
            >
              <span className={cn("grid size-5 place-items-center rounded-full text-[11px] font-extrabold", active ? "bg-white/20" : "bg-track")} aria-hidden>{i.letter}</span>
              {i.short} <span className="font-semibold opacity-70">({i.label})</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function FilterFields({ state, update, errors, className, hasBrandTerms = false }) {
  const toggleIntent = (value) => update({ intents: state.intents.includes(value) ? state.intents.filter((v) => v !== value) : [...state.intents, value] })
  return (
    <div className={cn("grid gap-4", className)}>
      <TextFilter id="ok-exclude" label="Exclude keywords containing" placeholder="e.g. cost" value={state.exclude} onCommit={(exclude) => update({ exclude })} />
      <TextFilter id="ok-url" label="Ranking URL contains" placeholder="e.g. /blog/" value={state.url} onCommit={(url) => update({ url })} />
      <Chips label="Position" options={POSITION_OPTIONS} value={state.position} onSelect={(position) => update({ position })} testId="ok-filter-position" />
      {hasBrandTerms ? <Chips label="Brand" options={BRAND_OPTIONS} value={state.brand} onSelect={(brand) => update({ brand })} testId="ok-filter-brand" /> : null}
      <IntentPills selected={state.intents} onToggle={toggleIntent} />
      <RangeFilter idPrefix="ok-vol" label="Volume" minValue={state.volMin} maxValue={state.volMax} onMin={(volMin) => update({ volMin })} onMax={(volMax) => update({ volMax })} error={errors.volume} />
      <RangeFilter idPrefix="ok-kd" label="KD" minValue={state.kdMin} maxValue={state.kdMax} onMin={(kdMin) => update({ kdMin })} onMax={(kdMax) => update({ kdMax })} error={errors.difficulty} />
    </div>
  )
}

const MOVE_STYLE = {
  all: "border-ink bg-card text-ink",
  new: "border-blue bg-blue-surface text-blue",
  up: "border-good bg-good-surface-strong text-good",
  down: "border-poor bg-poor-surface text-poor",
}
const MOVE_LABEL = { all: "All changes" }
const MOVE_COUNT = { new: "added", up: "up", down: "down" }

/** Movement pills (design reference): All changes / New N / Improved N / Declined N; the counts are the whole domain's. */
function MovementPills({ value, onSelect, movement }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Movement" data-testid="ok-filter-movement">
      {MOVEMENT_OPTIONS.map((o) => {
        const active = value === o.value
        const n = MOVE_COUNT[o.value] ? movement?.[MOVE_COUNT[o.value]] : null
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(o.value)}
            className={cn(
              "h-9 rounded-full border-[1.5px] px-3 text-[12px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
              active ? MOVE_STYLE[o.value] : "border-line bg-card text-ink hover:border-line-hover",
            )}
          >
            {MOVE_LABEL[o.value] ?? o.label}
            {typeof n === "number" ? <span className="tabular-nums" title={formatExact(n)}> {formatCompact(n)}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

/** The toolbar's keyword search: one row-height field with the search icon inside (reference: 40px, 11px radius). */
function SearchField({ value, onCommit }) {
  const props = useDraft(value, onCommit, SEARCH_DEBOUNCE_MS)
  return (
    <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-[11px] border border-line bg-card px-3 text-text-faint focus-within:border-indigo focus-within:ring-[3px] focus-within:ring-indigo/20">
      <Search className="size-[15px] flex-none" aria-hidden />
      <span className="sr-only">Search keywords</span>
      <input
        type="search"
        placeholder="Search keyword"
        maxLength={MAX_TEXT_LENGTH}
        autoComplete="off"
        className="h-full min-w-0 flex-1 border-0 bg-transparent text-[13px] text-foreground outline-none placeholder:text-text-faint"
        {...props}
      />
    </label>
  )
}

/**
 * @param {{ state: import("./types").PageState, update: (patch: object) => void, built: ReturnType<typeof import("./buildKeywordFilters").buildKeywordFilters>,
 *   activeCount: number, onClearAll: () => void, movement?: { added: number|null, up: number|null, down: number|null }, onGroup: (g: string) => void }} props
 */
export default function FilterBar({ state, update, built, activeCount, onClearAll, hasBrandTerms = false, movement, onGroup }) {
  const [open, setOpen] = useState(false)
  // "More filters" counts what is applied inside the drawer (search and movement are visible in the toolbar itself).
  const drawerCount = Math.max(0, activeCount - (state.q.trim() ? 1 : 0) - (state.movement !== "all" ? 1 : 0))
  const notice = built.tooMany ? (
    <p role="alert" className="rounded-[12px] border border-fair-border bg-fair-surface-soft px-3 py-2 text-[13px] text-fair-ink" data-testid="ok-too-many">{built.message}</p>
  ) : null

  return (
    <div className="flex flex-col gap-3" data-testid="ok-filter-bar">
      <div className="flex flex-wrap items-center gap-2.5">
        <MovementPills value={state.movement} onSelect={(mv) => update({ movement: mv })} movement={movement} />
        <span className="ml-1.5 text-[13px] font-bold text-text-soft" aria-hidden>Group by</span>
        <SegmentedControl size="sm" label="Group by" options={GROUP_OPTIONS} value={state.group} onChange={onGroup} className="bg-segment-track" />
        <SearchField value={state.q} onCommit={(q) => update({ q })} />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button type="button" variant="outline" className="h-10" data-testid="ok-filters-button">
              <SlidersHorizontal className="size-4" aria-hidden /> More filters
              {drawerCount ? <span className="ml-0.5 rounded-full bg-ink px-1.5 text-[11px] font-extrabold text-white tabular-nums" aria-label={`${drawerCount} applied`}>{drawerCount}</span> : null}
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
            <SheetHeader>
              <SheetTitle>More filters</SheetTitle>
              <SheetDescription>Results update as you apply each filter.</SheetDescription>
            </SheetHeader>
            <div className="mt-4 space-y-4">
              <FilterFields state={state} update={update} errors={built.errors} hasBrandTerms={hasBrandTerms} />
              {notice}
            </div>
            <SheetFooter className="mt-6 gap-2 sm:space-x-0">
              <Button type="button" variant="outline" onClick={onClearAll} disabled={!activeCount}>Clear all</Button>
              <Button type="button" onClick={() => setOpen(false)}>Done</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>
      {notice && !open ? notice : null}
    </div>
  )
}
