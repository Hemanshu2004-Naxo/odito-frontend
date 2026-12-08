"use client"

import { useEffect, useMemo, useState } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { RepeatRows } from './RepeatRows'
import { INPUT } from './FormField'
import { Button } from '@/components/ui/button'
import { useSocialBusinessProfile, useUpdateSocialBusinessProfile } from '@/hooks/useSocialMediaAI'
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { blankToNull, linesToList, listToLines } from '@/lib/socialMedia/businessProfile'
import { strategySuggestions } from '@/lib/socialMedia/brandKitForm'

const fromProfile = (p) => ({
  goals: listToLines(p?.goals || []),
  contentPillars: listToLines(p?.contentPillars || []),
  competitors: (p?.competitors || []).map((c) => ({ name: c.name || '', website: c.website || '' })),
})
const toPayload = (d) => ({
  goals: linesToList(d.goals),
  contentPillars: linesToList(d.contentPillars),
  competitors: d.competitors.filter((c) => c.name.trim() || c.website.trim()).map((c) => ({ name: c.name, website: blankToNull(c.website) })),
})

/**
 * "Your goals, pillars and competitors" on AI Strategy: the stored goals, content pillars and competitors (the fields the Brand
 * Kit used to edit), with one Save that sends only these three. When a strategy has been generated, the goals and pillar names
 * it proposed are offered as suggestions; nothing is added until the user clicks one and saves.
 */
export function StrategyInputs({ projectId, strategy = null }) {
  const profile = useSocialBusinessProfile(projectId)
  const editable = profile.data?.editableProfile
  const saved = useMemo(() => fromProfile(editable), [editable])
  const [draft, setDraft] = useState(saved)
  const [touched, setTouched] = useState(false)
  const [done, setDone] = useState(false)
  const mutation = useUpdateSocialBusinessProfile(projectId)
  useEffect(() => { if (!touched) setDraft(saved) }, [saved, touched])
  const dirty = JSON.stringify(toPayload(draft)) !== JSON.stringify(toPayload(saved))
  useUnsavedChangesWarning(dirty)
  if (!editable) return null

  const suggestions = strategySuggestions(strategy, draft)
  const set = (k, v) => { setDraft((d) => ({ ...d, [k]: v })); setTouched(true); setDone(false) }
  const accept = (k, item) => set(k, [draft[k].trim(), item].filter(Boolean).join('\n'))
  const error = mutation.isError ? describeApiError(mutation.error, 'Could not save. Your edits are still here.').message : null

  function save() {
    mutation.mutate(toPayload(draft), { onSuccess: () => { setTouched(false); setDone(true) } })
  }

  const suggest = (field, items, label) => (items.length ? (
    <div className="mt-2" data-testid={`suggest-${field}`}>
      <p className="text-xs text-text-faint">Suggested by your strategy — add the ones you agree with:</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <button key={item} type="button" onClick={() => accept(field, item)} aria-label={`Add ${label} “${item}”`} className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-xs font-semibold text-text-soft hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40">
            <Plus className="size-3" aria-hidden="true" />{item}
          </button>
        ))}
      </div>
    </div>
  ) : null)

  return (
    <section id="strategy-inputs" aria-labelledby="strategy-inputs-title" className="scroll-mt-24 rounded-card border border-line bg-card p-5" data-testid="strategy-inputs">
      <h2 id="strategy-inputs-title" className="text-base font-bold text-foreground">Your goals, pillars and competitors</h2>
      <p className="mt-0.5 text-sm text-text-soft">Optional. The strategy is built from these. Saving does not regenerate anything.</p>
      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div>
          <label htmlFor="si-goals" className="mb-1.5 block text-sm font-semibold text-text-soft">Goals</label>
          <textarea id="si-goals" rows={3} value={draft.goals} onChange={(e) => set('goals', e.target.value)} className={`${INPUT} resize-y`} aria-describedby="si-goals-hint" />
          <p id="si-goals-hint" className="mt-1 text-xs text-text-faint">One per line, up to 10.</p>
          {suggest('goals', suggestions.goals, 'goal')}
        </div>
        <div>
          <label htmlFor="si-pillars" className="mb-1.5 block text-sm font-semibold text-text-soft">Content pillars</label>
          <textarea id="si-pillars" rows={3} value={draft.contentPillars} onChange={(e) => set('contentPillars', e.target.value)} className={`${INPUT} resize-y`} aria-describedby="si-pillars-hint" />
          <p id="si-pillars-hint" className="mt-1 text-xs text-text-faint">Themes to keep returning to, one per line, up to 10.</p>
          {suggest('contentPillars', suggestions.contentPillars, 'pillar')}
        </div>
      </div>
      <div className="mt-5">
        <RepeatRows label="Competitors" rows={draft.competitors} onChange={(r) => set('competitors', r)} max={10} addLabel="Add a competitor" testId="si-competitors"
          fields={[{ key: 'name', label: 'Name', max: 100 }, { key: 'website', label: 'Website (optional)', max: 500 }]} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={!dirty || mutation.isPending} data-testid="strategy-inputs-save">
          {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}{mutation.isPending ? 'Saving…' : 'Save'}
        </Button>
        <p role="status" className="text-sm">
          {error ? <span className="font-semibold text-poor-ink">{error}</span> : dirty ? <span className="font-semibold text-fair-ink">Unsaved changes.</span> : done ? <span className="font-semibold text-good-ink">Saved.</span> : null}
        </p>
      </div>
    </section>
  )
}

export default StrategyInputs
