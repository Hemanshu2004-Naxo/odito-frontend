"use client"

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2, PenLine } from 'lucide-react'
import { useSocialBusinessProfile, useUpdateSocialBusinessProfile } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'

const MAX = 1000

/**
 * The business summary the AI writes from, editable right where the strategy is reviewed. It is the Business profile's own
 * description (a social-only override; the Google / project value is shown until the customer types their own), saved with the
 * same endpoint as the Business profile page, so both always show the same words. Saving it does not regenerate anything: the
 * strategy page says when the profile changed and offers to regenerate.
 */
export function StrategyBusinessSummary({ projectId }) {
  const profile = useSocialBusinessProfile(projectId)
  const save = useUpdateSocialBusinessProfile(projectId)
  const own = profile.data?.editableProfile?.overrides?.description || ''
  const resolved = profile.data?.resolvedProfile?.business?.description?.value || ''
  const current = own || resolved
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(current)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => { if (!editing) setDraft(current) }, [current, editing])

  if (profile.isLoading || !profile.data) return null

  function submit(e) {
    e.preventDefault()
    setError(null)
    save.mutate({ overrides: { description: draft.trim() || null } }, {
      onSuccess: () => { setEditing(false); setSaved(true) },
      onError: (err) => setError(describeApiError(err, 'Could not save the summary.').message),
    })
  }

  return (
    <section className="rounded-card border border-line bg-card p-5 " data-testid="business-summary" aria-labelledby="business-summary-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="business-summary-title" className="text-base font-bold text-foreground">Your business, in a few sentences</h2>
          <p className="mt-0.5 text-sm text-text-soft">The AI writes your strategy and posts from this. Keep it true and specific.</p>
        </div>
        {!editing && (
          <button type="button" onClick={() => { setSaved(false); setEditing(true) }} data-testid="business-summary-edit" className="inline-flex items-center gap-1.5 rounded-control border border-line bg-card px-3 py-1.5 text-sm font-semibold text-text-soft hover:bg-surface-subtle">
            <PenLine className="h-4 w-4" aria-hidden="true" />Edit
          </button>
        )}
      </div>
      {editing ? (
        <form onSubmit={submit} className="mt-3">
          <label htmlFor="business-summary-input" className="sr-only">Business summary</label>
          <textarea id="business-summary-input" rows={4} maxLength={MAX} value={draft} onChange={(e) => setDraft(e.target.value)} data-testid="business-summary-input" className="w-full resize-y rounded-control border border-line px-3 py-2 text-sm text-foreground focus:border-indigo focus:outline-none focus:ring-2 focus:ring-indigo/20" />
          <p className="mt-1 text-right text-xs text-text-faint">{draft.length}/{MAX}</p>
          {error && <p role="alert" className="mt-1 text-sm text-poor-ink">{error}</p>}
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={() => { setEditing(false); setDraft(current); setError(null) }} disabled={save.isPending} className="rounded-control border border-line bg-card px-4 py-2 text-sm font-semibold text-text-soft hover:bg-surface-subtle disabled:opacity-60">Cancel</button>
            <button type="submit" disabled={save.isPending || draft.trim() === current.trim()} data-testid="business-summary-save" className="inline-flex items-center gap-2 rounded-control bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60">
              {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Save summary
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className={`mt-3 whitespace-pre-wrap text-sm ${current ? 'text-foreground' : 'text-text-faint'}`} data-testid="business-summary-text">{current || 'No summary yet. Add one so the AI knows what you do.'}</p>
          {saved && <p role="status" className="mt-2 text-sm text-good-ink">Saved. Regenerate the strategy when you want it to use the new summary.</p>}
          <p className="mt-2 text-xs text-text-faint">More details (services, audience, brand) are in <Link href="/app/social-media/business-profile" className="font-semibold text-indigo hover:text-indigo">Business profile</Link>.</p>
        </>
      )}
    </section>
  )
}

export default StrategyBusinessSummary
