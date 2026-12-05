"use client"

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useWeeklySettings, useSaveWeeklySettings } from '@/hooks/useWeeklyPlan'
import { weeklyErrorMessage } from '@/lib/weekly/weeklyView'
import { Note } from './parts'

export const DAYS = Object.freeze(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])

/**
 * Weekly Tasks settings: plan day/time (in the project's timezone), weekly email, developer tasks, and how many tracked
 * keywords the weekly check covers (0–50; each keyword is a small DataForSEO purchase). Saves only what changed.
 */
export default function WeeklySettingsPanel({ projectId, timezoneLabel }) {
  const q = useWeeklySettings(projectId)
  const save = useSaveWeeklySettings(projectId)
  const s = q.data?.settings
  const [form, setForm] = useState(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => { if (s) setForm({ dayOfWeek: s.dayOfWeek, localTime: s.localTime, emailEnabled: s.emailEnabled, includeDev: s.includeDev, rankRescanMax: s.rankRescanMax }) }, [s?.dayOfWeek, s?.localTime, s?.emailEnabled, s?.includeDev, s?.rankRescanMax]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!s || !form) return null
  const changed = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== s[k]))
  const onSave = async () => { setSaved(false); try { await save.mutateAsync(changed); setSaved(true) } catch { /* shown below */ } }
  return (
    <details className="rounded-section border border-line bg-card p-3" data-testid="weekly-settings">
      <summary className="cursor-pointer text-[13px] font-extrabold">Weekly settings</summary>
      <div className="mt-3 flex flex-col gap-3 text-[13px]">
        {!s.schedulerOn && <Note>Automatic weekly plans are switched off on this server, so plans are only made when you press Generate now.</Note>}
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="wk-day">New plan every</label>
          <select id="wk-day" className="h-8 rounded-[8px] border border-line bg-background px-2" value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: Number(e.target.value) })}>
            {DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
          </select>
          <label htmlFor="wk-time">at</label>
          <input id="wk-time" type="time" className="h-8 rounded-[8px] border border-line bg-background px-2" value={form.localTime} onChange={(e) => setForm({ ...form, localTime: e.target.value })} />
          {timezoneLabel && <span className="text-text-soft">({timezoneLabel})</span>}
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.emailEnabled} onChange={(e) => setForm({ ...form, emailEnabled: e.target.checked })} />Email me when a new plan is ready</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.includeDev} onChange={(e) => setForm({ ...form, includeDev: e.target.checked })} />Include developer tasks</label>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="wk-rescan">Re-check up to</label>
          <input id="wk-rescan" type="number" min={0} max={50} className="h-8 w-20 rounded-[8px] border border-line bg-background px-2" value={form.rankRescanMax} onChange={(e) => setForm({ ...form, rankRescanMax: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })} />
          <span className="text-text-soft">tracked keywords before each plan (0 = off)</span>
        </div>
        {save.isError && <Note tone="poor">{weeklyErrorMessage(save.error)}</Note>}
        <div className="flex items-center gap-3">
          <Button size="sm" onClick={onSave} disabled={!Object.keys(changed).length || save.isPending}>{save.isPending ? 'Saving…' : 'Save settings'}</Button>
          {saved && !Object.keys(changed).length && <span className="text-[12px] text-good-ink">Saved</span>}
        </div>
      </div>
    </details>
  )
}
