"use client"

import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { RepeatRows } from './RepeatRows'
import { Button } from '@/components/ui/button'
import { useUpdateSocialBusinessProfile } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { blankToNull } from '@/lib/socialMedia/businessProfile'

const toRows = (offers) => (offers || []).map((o) => ({ name: o.name || '', description: o.description || '', url: o.url || '' }))
const toPayload = (rows) => rows.filter((o) => o.name.trim() || o.description.trim() || o.url.trim()).map((o) => ({ name: o.name, description: o.description, url: blankToNull(o.url) }))

/**
 * Offers (Business Profile › What you offer): the stored `offers` list, the same field the Brand Kit used to edit. Saves on
 * its own, like services and products, and sends only `offers`.
 */
export function OffersEditor({ projectId, offers }) {
  const saved = useMemo(() => toRows(offers), [offers])
  const [rows, setRows] = useState(saved)
  const [touched, setTouched] = useState(false)
  const [done, setDone] = useState(false)
  const mutation = useUpdateSocialBusinessProfile(projectId)
  useEffect(() => { if (!touched) setRows(saved) }, [saved, touched])
  const dirty = JSON.stringify(toPayload(rows)) !== JSON.stringify(toPayload(saved))
  const error = mutation.isError ? describeApiError(mutation.error, 'Could not save your offers. Your edits are still here.').message : null

  function save() {
    mutation.mutate({ offers: toPayload(rows) }, { onSuccess: () => { setTouched(false); setDone(true) } })
  }

  return (
    <div className="mt-6 border-t border-line-row pt-5" data-testid="offers">
      <h3 className="text-[15px] font-extrabold text-foreground">Offers</h3>
      <p className="mb-3 mt-0.5 text-[12px] text-text-faint">Current deals or promotions Social AI may mention. Optional.</p>
      <RepeatRows
        label="Offers" showLabel={false} rows={rows} max={10} addLabel="Add an offer" testId="offers-rows"
        onChange={(r) => { setRows(r); setTouched(true); setDone(false) }}
        fields={[{ key: 'name', label: 'Name', max: 100 }, { key: 'url', label: 'Link (optional)', max: 500 }, { key: 'description', label: 'Description', max: 500, wide: true }]}
      />
      {(dirty || error || done) && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {dirty && (
            <Button type="button" size="sm" onClick={save} disabled={mutation.isPending} data-testid="offers-save">
              {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}{mutation.isPending ? 'Saving…' : 'Save offers'}
            </Button>
          )}
          <p role="status" className="text-sm">
            {error ? <span className="font-semibold text-poor-ink">{error}</span> : done && !dirty ? <span className="font-semibold text-good-ink">Offers saved.</span> : null}
          </p>
        </div>
      )}
    </div>
  )
}

export default OffersEditor
