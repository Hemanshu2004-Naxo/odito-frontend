"use client"

import { useRef, useState } from 'react'
import { Loader2, Trash2, Upload } from 'lucide-react'
import { ErrorNote, INPUT, SECONDARY_BUTTON } from './FormField'
import { useUploadSocialBrandFont, useDeleteSocialBrandFont } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { fontState } from '@/lib/socialMedia/brandKitForm'

export const FONT_ACCEPT = '.ttf,.otf,.woff2'
export const MAX_FONT_MB = 5
const WEIGHTS = [{ id: 'regular', label: 'Regular' }, { id: 'bold', label: 'Bold (optional)' }]

/** A file the browser can already tell is not acceptable (the server checks the real bytes, the family name and a test render). */
export function fontFileProblem(file) {
  if (!file) return null
  if (!/\.(ttf|otf|woff2)$/i.test(file.name || '')) return 'Upload a TTF, OTF or WOFF2 font file.'
  if (file.size > MAX_FONT_MB * 1024 * 1024) return `Font files must be ${MAX_FONT_MB} MB or smaller.`
  return null
}

/**
 * ONE control for one font role (heading or body): choose a font the design renderer ships, or upload the brand's own
 * (Regular, optional Bold). What designs use, in order: an uploaded font > the chosen font > the default.
 *
 * The chosen font is part of the Brand Kit form (saved with "Save changes"); an upload or removal saves straight away
 * (the file goes through the server's checks and test render). Uploaded files stay private to Odito's renderer.
 */
export function BrandFontField({ projectId, role, label, value, onChange, uploaded, families, fallback }) {
  const upload = useUploadSocialBrandFont(projectId)
  const remove = useDeleteSocialBrandFont(projectId)
  const inputRef = useRef(null)
  const [weight, setWeight] = useState(null)
  const [localError, setLocalError] = useState(null)
  const busy = upload.isPending || remove.isPending
  const serverError = upload.isError ? describeApiError(upload.error, 'The font upload failed.').message : remove.isError ? describeApiError(remove.error, 'Could not remove the font.').message : null
  const uploadedFamily = uploaded?.regular?.family || uploaded?.bold?.family || null
  const state = fontState({ name: value, uploadedFamily, families, fallback })
  const id = `bk-font-${role}`

  function pick(w) { setWeight(w); setLocalError(null); inputRef.current?.click() }
  function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !weight) return
    const problem = fontFileProblem(file)
    setLocalError(problem)
    if (problem) return
    remove.reset()
    upload.mutate({ file, role, weight })
  }

  return (
    <div data-testid={`brand-font-${role}`}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-text-soft">{label}</label>
      {state.mode === 'uploaded' ? (
        <p className="text-sm text-foreground" data-testid={`brand-font-${role}-uploaded`}>
          Your uploaded font <span className="font-semibold">{state.family}</span> is used in every design. Remove the uploaded files to choose a font instead.
        </p>
      ) : (
        <>
          <select id={id} value={state.choice} onChange={(e) => onChange(e.target.value)} className={`${INPUT} sm:max-w-xs`} aria-describedby={`${id}-note`}>
            <option value="">Default ({fallback})</option>
            {families.map((f) => <option key={f} value={f}>{f}</option>)}
            {state.mode === 'unsupported' && <option value={state.choice}>{state.choice} (not available)</option>}
          </select>
          <p id={`${id}-note`} className={`mt-1 text-xs ${state.mode === 'unsupported' ? 'text-fair-ink' : 'text-text-faint'}`} data-testid={`brand-font-${role}-note`}>
            {state.mode === 'unsupported'
              ? `Designs cannot draw “${state.choice}”, so they use ${fallback}. Choose one of the fonts above, or upload the font file.`
              : 'Or upload your own font below. An uploaded font is used instead of the one chosen here.'}
          </p>
        </>
      )}

      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {WEIGHTS.map((w) => {
          const f = uploaded?.[w.id]
          const pending = busy && weight === w.id
          const short = w.id === 'bold' ? 'bold' : 'regular'
          return (
            <li key={w.id} className="flex items-center justify-between gap-2 rounded-tile border border-line px-3 py-2" data-testid={`brand-font-${role}-${w.id}`}>
              <span className="min-w-0 text-sm">
                <span className="block font-medium text-text-soft">{w.label}</span>
                <span className="block truncate text-xs text-text-faint">{f ? `${f.family} · ${f.format.toUpperCase()} · ${Math.round(f.size / 1024)} KB` : 'No file uploaded'}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => pick(w.id)} disabled={busy} aria-label={`${f ? 'Replace' : 'Upload'} ${label.toLowerCase()} ${short}`} className={SECONDARY_BUTTON}>
                  {pending && upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}{f ? 'Replace' : 'Upload'}
                </button>
                {f && (
                  <button type="button" onClick={() => { setWeight(w.id); upload.reset(); remove.mutate({ role, weight: w.id }) }} disabled={busy} aria-label={`Remove ${label.toLowerCase()} ${short}`} className="inline-flex h-9 w-9 items-center justify-center rounded-control text-poor-ink hover:bg-poor-surface disabled:opacity-60">
                    {pending && remove.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
                  </button>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      <input ref={inputRef} type="file" accept={FONT_ACCEPT} onChange={onFile} className="hidden" aria-label={`Choose a ${label.toLowerCase()} file`} data-testid={`brand-font-${role}-input`} />
      <ErrorNote className="mt-2">{localError || serverError}</ErrorNote>
    </div>
  )
}

/** The note shown once under both font controls. */
export function FontLicenceNote() {
  return (
    <p className="text-xs text-text-faint" data-testid="brand-font-note">
      Font files: TTF, OTF or WOFF2, up to {MAX_FONT_MB} MB each. Uploads and removals save straight away. Only upload fonts your licence lets you use in designs.
    </p>
  )
}
