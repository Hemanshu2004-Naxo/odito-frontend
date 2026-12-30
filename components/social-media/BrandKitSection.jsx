"use client"

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Loader2 } from 'lucide-react'
import { BrandLogoCard } from './BrandLogoCard'
import { BrandFontField, FontLicenceNote } from './BrandFontsCard'
import { SocialMediaImage } from './SocialMediaImage'
import { INPUT } from './FormField'
import { Button } from '@/components/ui/button'
import { useUpdateSocialBusinessProfile } from '@/hooks/useSocialMediaAI'
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { hasValue } from '@/lib/socialMedia/businessProfile'
import {
  COLOR_KEYS, COLOR_LABELS, LIMITS, brandKitInitial, brandKitPayload, fieldError, shown as shownValue, unsavedMerges,
  previouslySaved, moveRequest, removeRequest,
} from '@/lib/socialMedia/brandKitForm'

const BUSINESS_PROFILE_HREF = '/app/social-media/business-profile'
const HEX6 = /^#[0-9a-f]{6}$/i
const HEX3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i
const toHex6 = (v) => (HEX6.test(v) ? v : HEX3.test(v) ? v.replace(HEX3, '#$1$1$2$2$3$3') : null)

function Card({ id, title, description, children, aside = null }) {
  return (
    <section aria-labelledby={`${id}-title`} className="rounded-card border border-line bg-card p-[18px] sm:p-[22px]" data-testid={`brandkit-${id}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id={`${id}-title`} className="text-[17px] font-extrabold leading-tight text-foreground">{title}</h3>
          {description && <p className="mt-0.5 text-[12px] text-text-faint">{description}</p>}
        </div>
        {aside}
      </div>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  )
}

function Label({ htmlFor, children, hint }) {
  return (
    <div className="mb-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-text-soft">{children}</label>
      {hint && <p className="text-xs text-text-faint">{hint}</p>}
    </div>
  )
}

const FieldError = ({ id, children }) => (children ? <p id={id} role="alert" className="mt-1 text-xs font-semibold text-poor-ink">{children}</p> : null)

/** One brand colour: a picker swatch and a hex input (validated), labelled. */
function ColorField({ name, label, value, onChange, onBlur, error }) {
  const id = `bk-${name}`
  const hex = toHex6(value)
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-line" style={{ background: hex || undefined }}>
          <input type="color" value={hex || '#ffffff'} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={`${label} colour picker`} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </span>
        <input
          id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} placeholder="#1A2B3C" maxLength={7}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
          className={`${INPUT} w-32 font-mono ${error ? 'border-poor' : ''}`}
        />
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  )
}

/**
 * The live preview: logo, business name, colours, fonts and tagline as they are in the form right now. Until the form is
 * saved it says so ("Unsaved preview"). The browser shows the chosen font only if it has it; designs use the renderer's copy.
 */
function BrandPreview({ resolvedProfile, values, unsaved }) {
  const { business, media } = resolvedProfile
  const name = business.name?.value || 'Your business'
  const color = (k) => toHex6(values[k]) || undefined
  // Quoted name plus a sans fallback: when the browser lacks the font, show a neutral sans, not the default serif.
  const font = (n) => (n?.trim() ? `"${n.trim().replace(/"/g, '')}", ui-sans-serif, system-ui, sans-serif` : undefined)
  return (
    <div className="rounded-card border border-line bg-card p-[18px] sm:p-[22px]" data-testid="brand-preview">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-extrabold text-foreground">Brand preview</h3>
        {unsaved && <span className="rounded-full bg-fair-surface px-2 py-0.5 text-[11px] font-semibold text-fair-ink" data-testid="brand-preview-unsaved">Unsaved preview</span>}
      </div>
      <div className="mt-3 rounded-tile border border-line p-5" style={{ fontFamily: font(values.fontBody) }}>
        <div className="flex items-center gap-3">
          {hasValue(media.logo) ? (
            <SocialMediaImage src={media.logo.value} alt="Business logo" className="size-10 shrink-0 rounded-control" />
          ) : (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-track text-sm font-bold text-text-faint" aria-hidden>{name.charAt(0).toUpperCase()}</span>
          )}
          <p className="text-lg font-extrabold leading-tight" data-testid="brand-preview-name" style={{ color: color('primaryColor'), fontFamily: font(values.fontHeading) }}>{name}</p>
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          <span className="block h-1.5 w-12 rounded-full bg-track" data-testid="brand-preview-accent" style={color('accentColor') ? { background: color('accentColor') } : undefined} />
          <span className="block h-1.5 w-6 rounded-full bg-track" data-testid="brand-preview-secondary" style={color('secondaryColor') ? { background: color('secondaryColor') } : undefined} />
        </div>
        {values.tagline.trim() && <p className="mt-3 text-sm font-semibold italic text-text-soft" data-testid="brand-preview-tagline">{values.tagline}</p>}
      </div>
    </div>
  )
}

/** Values saved under fields the Brand Kit no longer has. Each can move to Business Profile or be removed; they save straight away. */
function PreviouslySaved({ projectId, editable, resolvedProfile }) {
  const items = previouslySaved(editable)
  const mutation = useUpdateSocialBusinessProfile(projectId)
  const [message, setMessage] = useState(null)
  if (!items.length) return null
  const current = { businessName: resolvedProfile.business.name?.value, description: resolvedProfile.business.description?.value }

  function move(item) {
    const req = moveRequest(item, editable, current)
    if (req.error) { setMessage({ tone: 'error', text: req.error }); return }
    if (req.replaces) {
      const what = item.key === 'otherAudiences' ? `add these to "Who are your customers?", which becomes:\n\n${req.combined}` : `replace your ${item.target.toLowerCase()} "${req.replaces}" with "${item.value}"`
      if (!window.confirm(`This will ${what}.\n\nContinue?`)) return
    }
    mutation.mutate(req.body, { onSuccess: () => setMessage({ tone: 'ok', text: `Moved to Business Profile › ${item.target}.` }), onError: (e) => setMessage({ tone: 'error', text: describeApiError(e, 'Could not move it.').message }) })
  }
  function remove(item) {
    if (!window.confirm(`Remove the saved ${item.label.toLowerCase()} "${item.value}"? Social AI will stop using it.`)) return
    mutation.mutate(removeRequest(item), { onSuccess: () => setMessage({ tone: 'ok', text: `${item.label} removed.` }), onError: (e) => setMessage({ tone: 'error', text: describeApiError(e, 'Could not remove it.').message }) })
  }

  return (
    <section aria-labelledby="bk-previous-title" className="rounded-card border border-fair-border bg-fair-surface p-[18px]" data-testid="brandkit-previous">
      <h3 id="bk-previous-title" className="text-[15px] font-extrabold text-fair-ink">Previously saved</h3>
      <p className="mt-0.5 text-[12px] text-fair-ink">Social AI still uses these. Business Profile is now the place for them: move each one there, or remove it. These actions save straight away.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.key} className="flex flex-col gap-2 rounded-tile border border-line bg-card p-3 sm:flex-row sm:items-center sm:justify-between" data-testid={`previous-${item.key}`}>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-text-soft">{item.label}</p>
              <p className="break-words text-sm text-foreground">{item.value}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button type="button" size="sm" variant="outline" disabled={mutation.isPending} onClick={() => move(item)}>Move to Business Profile</Button>
              <Button type="button" size="sm" variant="ghost" disabled={mutation.isPending} onClick={() => remove(item)} className="text-poor-ink">Remove</Button>
            </div>
          </li>
        ))}
      </ul>
      {message && <p role="status" className={`mt-2 text-sm font-semibold ${message.tone === 'error' ? 'text-poor-ink' : 'text-good-ink'}`}>{message.text}</p>}
    </section>
  )
}

/**
 * Settings › Brand kit — how the brand looks and sounds. Everything is optional.
 *   Look: logo, colours, heading and body fonts · Sound: tone (read-only), voice notes, tagline, why customers choose you,
 *   phrases to avoid · Advanced (collapsed): anything else the AI should know.
 * One "Save changes" sends only the fields that changed (lib/socialMedia/brandKitForm.js). Logo and font files save as
 * soon as they are uploaded or removed. Goals, pillars and competitors are on AI Strategy; offers on Business Profile.
 */
export function BrandKitSection({ projectId, resolvedProfile, editableProfile, designFonts }) {
  const initial = useMemo(() => brandKitInitial(editableProfile), [editableProfile])
  const [edits, setEdits] = useState({})
  const [errors, setErrors] = useState({})
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const mutation = useUpdateSocialBusinessProfile(projectId)
  // dirty = something to save, or something typed that is not valid yet (Save then says what to fix)
  const pending = brandKitPayload(initial, edits)
  const dirty = Object.keys(pending.payload).length > 0 || Object.keys(pending.errors).length > 0
  useUnsavedChangesWarning(dirty)

  const families = designFonts?.families || []
  const fallback = designFonts?.default || 'Poppins'
  const value = (k) => shownValue(initial, edits, k)
  const values = Object.fromEntries(Object.keys(initial).map((k) => [k, value(k)]))
  const set = (k) => (v) => { setJustSaved(false); setEdits((e) => ({ ...e, [k]: typeof v === 'string' ? v : v.target.value })); setErrors((er) => ({ ...er, [k]: null })) }
  const blur = (k) => () => setErrors((er) => ({ ...er, [k]: edits[k] !== undefined ? fieldError(k, edits[k]) : null }))
  const pendingMerges = unsavedMerges(editableProfile)
  const tone = editableProfile?.toneOfVoice?.primary

  function save() {
    const { payload, errors: errs } = brandKitPayload(initial, edits)
    setErrors(errs)
    if (errs.aiNotes) setAdvancedOpen(true)
    if (!Object.keys(payload).length || mutation.isPending) return
    const sent = Object.keys(edits).filter((k) => !errs[k])
    mutation.mutate(payload, {
      // the response is the re-saved profile (already in the cache): drop the edits it now contains, keep the rest
      onSuccess: () => { setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !sent.includes(k)))); setJustSaved(true) },
    })
  }
  const saveError = mutation.isError ? describeApiError(mutation.error, 'Could not save your changes. Your edits are still here.').message : null

  const textArea = (key, { label, hint, rows = 4, placeholder = '' }) => (
    <div>
      <Label htmlFor={`bk-${key}`} hint={hint}>{label}</Label>
      <textarea
        id={`bk-${key}`} rows={rows} value={value(key)} onChange={set(key)} onBlur={blur(key)} placeholder={placeholder}
        aria-invalid={errors[key] ? true : undefined} aria-describedby={errors[key] ? `bk-${key}-error` : undefined}
        className={`${INPUT} resize-y ${errors[key] ? 'border-poor' : ''}`}
      />
      {pendingMerges.includes(key) && edits[key] === undefined && (
        <p className="mt-1 text-xs text-text-faint" data-testid={`bk-${key}-merged`}>Combined from your earlier Brand Kit fields. Edit and save to make this the one Social AI uses.</p>
      )}
      <FieldError id={`bk-${key}-error`}>{errors[key]}</FieldError>
    </div>
  )

  const look = (
    <Card id="look" title="Look" description="How your designs look. Optional: anything left empty is not assumed.">
      <BrandLogoCard projectId={projectId} logo={resolvedProfile.media.logo} embedded />
      <div>
        <p className="mb-1.5 text-sm font-semibold text-text-soft">Colours</p>
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-3">
          {COLOR_KEYS.map((k) => <ColorField key={k} name={k} label={COLOR_LABELS[k]} value={value(k)} onChange={set(k)} onBlur={blur(k)} error={errors[k]} />)}
        </div>
      </div>
      <BrandFontField projectId={projectId} role="heading" label="Heading font" value={value('fontHeading')} onChange={set('fontHeading')} uploaded={editableProfile?.brand?.fonts?.heading} families={families} fallback={fallback} />
      <BrandFontField projectId={projectId} role="body" label="Body font" value={value('fontBody')} onChange={set('fontBody')} uploaded={editableProfile?.brand?.fonts?.body} families={families} fallback={fallback} />
      <FontLicenceNote />
    </Card>
  )

  return (
    <div className="flex flex-col gap-[18px] pb-24" data-testid="brand-kit">
      <PreviouslySaved projectId={projectId} editable={editableProfile} resolvedProfile={resolvedProfile} />

      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-[18px]">
          {look}
          {/* on small screens the preview sits right under Look; on wide screens it stays beside the form */}
          <div className="lg:hidden"><BrandPreview resolvedProfile={resolvedProfile} values={values} unsaved={dirty} /></div>

          <Card id="sound" title="Sound" description="How your posts sound.">
            <div data-testid="brandkit-tone">
              <p className="mb-1.5 text-sm font-semibold text-text-soft">Tone of voice</p>
              <p className="break-words text-sm text-foreground">{tone || <span className="text-text-faint">Not added yet</span>}</p>
              <Link href={`${BUSINESS_PROFILE_HREF}#bp-tone`} className="mt-0.5 inline-block text-xs font-semibold text-indigo hover:text-indigo-hover">Edit on Business Profile</Link>
            </div>
            {textArea('voiceNotes', { label: 'Voice notes', hint: 'How your brand talks and comes across. For example: like a trusted friend, calm, never pushy.' })}
            <div>
              <Label htmlFor="bk-tagline">Tagline</Label>
              <input id="bk-tagline" type="text" maxLength={LIMITS.tagline} value={value('tagline')} onChange={set('tagline')} onBlur={blur('tagline')} className={INPUT} />
            </div>
            {textArea('whyChooseUs', { label: 'Why customers choose you', hint: 'One reason per line. For example: open late on weekdays.' })}
            {textArea('prohibitedPhrases', { label: 'Phrases to avoid', hint: 'One per line. Social AI never uses these.', rows: 3 })}
          </Card>

          <section aria-labelledby="advanced-title" className="rounded-card border border-line bg-card" data-testid="brandkit-advanced">
            <h3 id="advanced-title" className="m-0">
              <button type="button" onClick={() => setAdvancedOpen((o) => !o)} aria-expanded={advancedOpen} aria-controls="advanced-body" className="flex w-full items-center gap-2 rounded-card px-[18px] py-4 text-left text-[17px] font-extrabold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40 sm:px-[22px]">
                <ChevronDown className={`size-4 shrink-0 text-text-faint transition-transform ${advancedOpen ? '' : '-rotate-90'}`} aria-hidden="true" />
                Advanced
              </button>
            </h3>
            {advancedOpen && (
              <div id="advanced-body" className="border-t border-line-row px-[18px] pb-5 pt-4 sm:px-[22px]">
                {textArea('aiNotes', { label: 'Anything else the AI should know', hint: 'Words to use, rules to follow, anything that does not fit above.', rows: 5 })}
              </div>
            )}
          </section>

          <p className="text-[12px] text-text-faint" data-testid="brandkit-moved-note">
            Goals, content pillars and competitors are on <Link href="/app/social-media/ai-strategy#strategy-inputs" className="font-semibold text-indigo hover:text-indigo-hover">AI Strategy</Link>. Offers, your business name, description and customers are on <Link href={BUSINESS_PROFILE_HREF} className="font-semibold text-indigo hover:text-indigo-hover">Business Profile</Link>.
          </p>
        </div>

        <div className="hidden lg:sticky lg:top-4 lg:block lg:self-start">
          <BrandPreview resolvedProfile={resolvedProfile} values={values} unsaved={dirty} />
        </div>
      </div>

      <div className="sticky bottom-3 z-10 flex flex-col gap-2 rounded-card border border-line bg-card px-[18px] py-3 shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between" data-testid="brandkit-save-bar">
        <p className="text-sm" role="status" aria-live="polite">
          {mutation.isPending ? <span className="text-text-soft">Saving…</span>
            : saveError ? <span className="font-semibold text-poor-ink" data-testid="brandkit-save-error">{saveError}</span>
              : Object.keys(errors).some((k) => errors[k]) ? <span className="font-semibold text-poor-ink">Fix the highlighted fields to save them.</span>
                : dirty ? <span className="font-semibold text-fair-ink">You have unsaved changes.</span>
                  : justSaved ? <span className="font-semibold text-good-ink" data-testid="brandkit-saved">Changes saved.</span>
                    : <span className="text-text-faint">All changes saved.</span>}
        </p>
        <Button type="button" size="lg" onClick={save} disabled={!dirty || mutation.isPending} data-testid="brandkit-save">
          {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {mutation.isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </div>
  )
}

export default BrandKitSection
