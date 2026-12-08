"use client"

import { useId } from 'react'
import { Loader2, Wand2 } from 'lucide-react'
import { MAX_INSTRUCTION_LENGTH, creativeLabel, instructionProblem } from '@/lib/socialMedia/studio'

// Suggestions only fill the box; they are the user's text to edit, not an action.
const SUGGESTIONS = ['Make the headline larger', 'Use a darker background', 'Make it look more premium', 'Use more white space']

/**
 * "Tell the AI what to change": a real refinement of the chosen design. The text goes to the server with the design's own id; the server
 * loads the post, the brief, the current image and the brand, makes a new image and returns it to Design Review - never approved.
 */
export function StudioRefinePanel({ target, value, onChange, busy, canAct, onApply }) {
  const id = useId()
  const problem = instructionProblem(value)
  const ready = !!target && value.trim().length > 0 && !problem
  return (
    <section className="rounded-card border border-line bg-card p-5 " data-testid="studio-refine" aria-label="Tell the AI what to change">
      <h3 className="text-base font-bold text-foreground">Tell the AI what to change</h3>
      <p className="mt-1 text-sm text-text-faint" data-testid="refine-target">
        {target ? <>Changing the <span className="font-semibold text-text-soft">{creativeLabel(target)}</span> design.</> : 'Choose one of the designs above, then describe the change.'}
      </p>
      <label htmlFor={id} className="sr-only">What should change?</label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={MAX_INSTRUCTION_LENGTH + 100}
        rows={3}
        disabled={!target}
        placeholder="e.g. Make the headline larger and use a darker background"
        data-testid="refine-input"
        className="mt-3 w-full resize-y rounded-control border border-line bg-card px-3 py-2 text-sm text-foreground placeholder:text-text-faint focus:border-indigo focus:outline-none focus:ring-2 focus:ring-indigo/20 disabled:bg-surface-subtle"
      />
      <div className="mt-1 flex items-center justify-between text-xs">
        <span className={problem ? 'text-poor-ink' : 'text-text-faint'} role={problem ? 'alert' : undefined}>{problem || 'The AI changes only what you ask. Your brand rules and facts stay the same.'}</span>
        <span className="text-text-faint">{value.length}/{MAX_INSTRUCTION_LENGTH}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" disabled={!target} onClick={() => onChange(s)} className="rounded-full border border-line bg-surface-subtle px-3 py-1 text-xs font-medium text-text-soft hover:bg-track disabled:cursor-not-allowed disabled:opacity-60">{s}</button>
        ))}
      </div>
      <button type="button" onClick={onApply} disabled={!ready || busy || !canAct} data-testid="apply-ai-changes" className="mt-4 inline-flex items-center gap-2 rounded-control bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Wand2 className="h-4 w-4" aria-hidden />}Apply AI changes
      </button>
    </section>
  )
}

export default StudioRefinePanel
