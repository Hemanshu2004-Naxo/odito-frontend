"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, ChevronDown, Loader2 } from 'lucide-react'
import { BusinessModelSelector } from './BusinessModelSelector'
import { ProductCatalog } from './ProductCatalog'
import { ResolvedBusinessFacts } from './ResolvedBusinessFacts'
import { ServicesEditor } from './ServicesEditor'
import { OffersEditor } from './OffersEditor'
import { SocialBusinessProfileBoundary } from './SocialBusinessProfileBoundary'
import { SourceBadge } from './SourceBadge'
import { INPUT } from './FormField'
import { Button } from '@/components/ui/button'
import { useProject } from '@/contexts/ProjectContext'
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning'
import { useSocialBusinessProfile, useUpdateSocialBusinessProfile } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { BRAND_KIT_HREF, googleConnectionLabel, formatDateTime, sourceLabel } from '@/lib/socialMedia/businessProfile'
import {
  OVERRIDE_FIELDS, TONE_OPTIONS, initialValues, shownText, buildSavePayload, isDirty, validateField, toneChoice, essentials, missingEssentialsSentence,
} from '@/lib/socialMedia/profileForm'

const SECTIONS = [
  { id: 'essentials', title: 'Essentials', defaultOpen: true },
  { id: 'offerings', title: 'What you offer', defaultOpen: true },
  { id: 'contact', title: 'Contact and location', defaultOpen: false },
  { id: 'social-ai-view', title: 'How Social AI sees your business', defaultOpen: false },
]
// which section a field (or jump target) lives in, so a link to it opens that section first
const SECTION_OF = {
  'bp-business-type': 'essentials', 'bp-businessName': 'essentials', 'bp-description': 'essentials', 'bp-category': 'essentials',
  'bp-audience': 'essentials', 'bp-tone': 'essentials', 'bp-phone': 'contact', 'bp-website': 'contact', 'bp-location': 'contact', 'bp-serviceArea': 'contact',
}

/** A collapsible section: the heading is the toggle (a real button with aria-expanded), the body is its region. */
function Section({ id, title, description, open, onToggle, children, aside = null }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 rounded-card border border-line bg-card" data-testid={`section-${id}`}>
      <div className="flex flex-wrap items-center gap-3 px-[18px] py-4 sm:px-[22px]">
        <h2 id={`${id}-title`} className="m-0 min-w-0 flex-1">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={`${id}-body`}
            className="flex w-full items-center gap-2 rounded-control text-left text-[17px] font-extrabold leading-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40"
          >
            <ChevronDown className={`size-4 shrink-0 text-text-faint transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden="true" />
            {title}
          </button>
          {description && <span className="mt-0.5 block pl-6 text-[12px] font-normal text-text-faint">{description}</span>}
        </h2>
        {aside}
      </div>
      {open && <div id={`${id}-body`} className="border-t border-line-row px-[18px] pb-5 pt-4 sm:px-[22px]">{children}</div>}
    </section>
  )
}

/** Label row: the label, a small source tag, and (for the user's own value) "Reset to original". */
function FieldLabel({ htmlFor, label, required, source, onReset }) {
  return (
    <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-text-soft">
        {label}{required && <span className="text-poor-ink" aria-hidden="true"> *</span>}
        {required && <span className="sr-only"> (required)</span>}
      </label>
      {source && source !== 'unavailable' && <SourceBadge source={source} />}
      {onReset && (
        <button type="button" onClick={onReset} data-testid={`${htmlFor}-reset`} className="ml-auto text-xs font-semibold text-indigo hover:text-indigo-hover focus-visible:outline-none focus-visible:underline">
          Reset to original
        </button>
      )}
    </div>
  )
}

function FieldMessage({ id, error, hint, testId }) {
  if (error) return <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-semibold text-poor-ink">{error}</p>
  if (hint) return <p id={`${id}-hint`} data-testid={testId} className="mt-1 text-xs text-text-faint">{hint}</p>
  return null
}

/**
 * Business Profile — what Social AI knows about the business, in four sections:
 *   1 Essentials (always open) · 2 What you offer · 3 Contact and location (collapsed) · 4 How Social AI sees it (collapsed).
 * Inputs show the value Social AI uses now (resolved by the backend) with its source. A prefilled value is NOT an
 * override: Save sends only the fields the user changed (lib/socialMedia/profileForm.js). Services and products keep
 * their own editors and saves; the business type saves on click.
 */
function BusinessProfileForm({ projectId, resolvedProfile, editableProfile, googleStatus }) {
  const initial = useMemo(() => initialValues(resolvedProfile), [resolvedProfile])
  const [edits, setEdits] = useState({})
  const [errors, setErrors] = useState({})
  const [open, setOpen] = useState(() => Object.fromEntries(SECTIONS.map((s) => [s.id, s.defaultOpen])))
  const [toneCustom, setToneCustom] = useState(() => toneChoice(initial.tone.text).choice === 'custom')
  const mutation = useUpdateSocialBusinessProfile(projectId)
  const [justSaved, setJustSaved] = useState(false)
  const dirty = isDirty(initial, edits)

  const model = editableProfile.businessModel
  const list = essentials(resolvedProfile)
  const done = list.filter((e) => e.done).length

  const setEdit = (key, value) => { setJustSaved(false); setEdits((e) => ({ ...e, [key]: value })); setErrors((er) => ({ ...er, [key]: null })) }
  const clearEdit = (key) => setEdits((e) => { const { [key]: _drop, ...rest } = e; return rest })
  const shown = (key) => shownText(key, initial, edits)

  const reset = (key) => {
    setJustSaved(false)
    if (initial[key].overridden) setEdits((e) => ({ ...e, [key]: { reset: true } }))
    else clearEdit(key)
    setErrors((er) => ({ ...er, [key]: null }))
  }

  const blur = (key) => {
    // clearing an input clears its override and brings the source value back (or flags a required field with none)
    if (OVERRIDE_FIELDS[key] && edits[key] !== undefined && typeof edits[key] === 'string' && !edits[key].trim() && initial[key].original) {
      if (initial[key].overridden) setEdits((e) => ({ ...e, [key]: { reset: true } }))
      else clearEdit(key)
      return
    }
    setErrors((er) => ({ ...er, [key]: validateField(key, initial, edits) }))
  }

  /** Open the section that holds `target` (an element id), then scroll to it and focus it. */
  const jumpTo = useCallback((target) => {
    const id = target.replace(/^#/, '')
    const section = SECTION_OF[id] || (SECTIONS.some((s) => s.id === id) ? id : null)
    if (section) setOpen((o) => ({ ...o, [section]: true }))
    const later = typeof window.requestAnimationFrame === 'function' ? window.requestAnimationFrame : (fn) => setTimeout(fn, 0)
    later(() => {
      const el = document.getElementById(id)
      if (!el) return
      el.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
      if (el.matches?.('input, textarea, select, button')) el.focus({ preventScroll: true })
    })
  }, [])

  // a link like /business-profile#bp-audience (from the strategy's gaps) opens the right section on arrival
  useEffect(() => { if (typeof window !== 'undefined' && window.location.hash) jumpTo(window.location.hash) }, [jumpTo])

  // warn before leaving with unsaved changes: closing / reloading the tab, and in-app links
  useUnsavedChangesWarning(dirty)

  function save() {
    const { payload, errors: errs } = buildSavePayload(initial, edits)
    const withErrors = Object.fromEntries(Object.entries(errs).filter(([, v]) => v))
    setErrors(withErrors)
    const firstError = Object.keys(withErrors)[0]
    if (firstError) jumpTo(`bp-${firstError}`)
    if (!Object.keys(payload).length || mutation.isPending) return
    const sent = Object.keys(edits).filter((k) => !withErrors[k])
    mutation.mutate(payload, {
      // the response is the re-resolved profile (already in the cache): drop the edits it now contains, keep the rest
      onSuccess: () => { setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !sent.includes(k)))); setJustSaved(true) },
    })
  }

  const saveError = mutation.isError ? describeApiError(mutation.error, 'Could not save your changes. Your edits are still here.').message : null

  const tagFor = (key) => {
    const e = edits[key]
    if (e && typeof e === 'object' && e.reset) return initial[key].original?.source || null
    if (typeof e === 'string' && e.trim() !== initial[key].text.trim()) return 'social_override'
    return initial[key].source
  }
  const canReset = (key) => {
    const e = edits[key]
    if (e && typeof e === 'object' && e.reset) return false
    return initial[key].overridden || (typeof e === 'string' && e.trim() !== initial[key].text.trim())
  }

  const textField = (key, { multiline = false, rows = 3, hint = null, placeholder = '', type = 'text' } = {}) => {
    const cfg = OVERRIDE_FIELDS[key]
    const id = `bp-${key}`
    const err = errors[key]
    // an override is never silent: say what Reset would bring back
    const orig = initial[key].overridden && edits[key] === undefined && initial[key].original
    if (orig) hint = `Original (${sourceLabel(orig.source)}): ${orig.text}`
    const props = {
      id, value: shown(key), maxLength: cfg.max, placeholder,
      onChange: (ev) => setEdit(key, ev.target.value), onBlur: () => blur(key),
      'aria-invalid': err ? true : undefined, 'aria-describedby': err ? `${id}-error` : hint ? `${id}-hint` : undefined,
      'aria-required': cfg.required || undefined,
      className: `${INPUT} ${multiline ? 'resize-y' : ''} ${err ? 'border-poor focus:border-poor focus:ring-poor/20' : ''}`,
    }
    return (
      <div>
        <FieldLabel htmlFor={id} label={cfg.label} required={cfg.required} source={tagFor(key)} onReset={canReset(key) ? () => reset(key) : null} />
        {multiline ? <textarea rows={rows} {...props} /> : <input type={type} {...props} />}
        <FieldMessage id={id} error={err} hint={hint} testId={orig ? `${id}-original` : undefined} />
      </div>
    )
  }

  const toneShown = shown('tone')
  const tone = toneCustom ? { choice: 'custom', custom: toneShown } : toneChoice(toneShown)

  return (
    <div className="flex flex-col gap-[18px] pb-24" key={projectId} data-testid="business-profile-page">
      <div className="flex flex-col gap-3 rounded-card border border-line bg-card px-[18px] py-4 sm:flex-row sm:items-center sm:justify-between sm:px-[22px]">
        <div className="flex items-center gap-3" data-testid="essentials-status">
          <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${done === list.length ? 'bg-good text-white' : 'bg-track text-text-soft'}`} aria-hidden="true">
            {done === list.length ? <CheckCircle2 className="size-5" /> : <span className="text-[13px] font-extrabold">{done}/{list.length}</span>}
          </span>
          <div>
            <p className="text-[15px] font-extrabold text-foreground">{done} of {list.length} essentials done</p>
            <p className="text-[12px] text-text-faint">{done === list.length ? 'Your profile is complete.' : missingEssentialsSentence(list)}</p>
          </div>
        </div>
        <nav aria-label="Business Profile sections" className="flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} onClick={(e) => { e.preventDefault(); jumpTo(s.id) }} className="rounded-full border border-line bg-card px-3 py-1 text-[13px] font-semibold text-text-soft transition-colors hover:bg-surface-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40">
              {s.title}
            </a>
          ))}
        </nav>
      </div>

      <Section id="essentials" title="Essentials" description="What Social AI needs to write for you. Prefilled from Google, your website and your project." open={open.essentials} onToggle={() => setOpen((o) => ({ ...o, essentials: !o.essentials }))}>
        <div className="flex flex-col gap-5">
          <div id="bp-business-type" className="scroll-mt-24">
            <BusinessModelSelector compact projectId={projectId} value={model} fact={resolvedProfile.business.businessModel} />
          </div>
          {textField('businessName')}
          {textField('description', { multiline: true, rows: 4 })}
          {textField('category', { hint: 'For example: Dental clinic, Digital marketing agency' })}

          <div>
            <FieldLabel htmlFor="bp-audience" label="Who are your customers?" required source={initial.audience.text || edits.audience ? 'social_override' : null} />
            <textarea
              id="bp-audience" rows={2} maxLength={500} value={shown('audience')} onChange={(e) => setEdit('audience', e.target.value)} onBlur={() => blur('audience')}
              placeholder="Small business owners in Nashik who need more leads"
              aria-required="true" aria-invalid={errors.audience ? true : undefined} aria-describedby={errors.audience ? 'bp-audience-error' : 'bp-audience-hint'}
              className={`${INPUT} resize-y ${errors.audience ? 'border-poor' : ''}`}
            />
            <FieldMessage id="bp-audience" error={errors.audience} hint='Example: "Small business owners in Nashik who need more leads"' />
          </div>

          <div>
            <FieldLabel htmlFor="bp-tone" label="Tone of voice" required source={initial.tone.text || edits.tone ? 'social_override' : null} />
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                id="bp-tone" value={tone.choice}
                onChange={(e) => {
                  const v = e.target.value
                  if (v === 'custom') { setToneCustom(true); setEdit('tone', tone.choice === 'custom' ? toneShown : '') }
                  else { setToneCustom(false); setEdit('tone', v) }
                }}
                onBlur={() => blur('tone')}
                aria-required="true" aria-invalid={errors.tone ? true : undefined} aria-describedby={errors.tone ? 'bp-tone-error' : undefined}
                className={`${INPUT} sm:w-56 ${errors.tone ? 'border-poor' : ''}`}
              >
                <option value="">Choose a tone…</option>
                {TONE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                <option value="custom">Custom…</option>
              </select>
              {tone.choice === 'custom' && (
                <input
                  id="bp-tone-custom" type="text" maxLength={200} value={toneShown} onChange={(e) => setEdit('tone', e.target.value)} onBlur={() => blur('tone')}
                  aria-label="Custom tone of voice" placeholder="For example: warm and reassuring" className={`${INPUT} flex-1`}
                />
              )}
            </div>
            <FieldMessage id="bp-tone" error={errors.tone} />
          </div>

          <p className="text-[12px] text-text-faint">
            Goals, content pillars and competitors are on{' '}
            <Link href="/app/social-media/ai-strategy#strategy-inputs" className="font-semibold text-indigo hover:text-indigo-hover">AI Strategy</Link>. Voice, why customers choose you and phrases to avoid are in{' '}
            <Link href={BRAND_KIT_HREF} className="font-semibold text-indigo hover:text-indigo-hover">Settings › Brand kit</Link>.
          </p>
        </div>
      </Section>

      <Section id="offerings" title="What you offer" description="At least one is needed for a complete profile." open={open.offerings} onToggle={() => setOpen((o) => ({ ...o, offerings: !o.offerings }))}>
        {model === 'service' && <ServicesEditor projectId={projectId} services={editableProfile.services} />}
        {model === 'product' && <ProductCatalog projectId={projectId} />}
        {!model && (
          <p className="text-sm text-text-soft" data-testid="catalog-choose-model">
            <button type="button" onClick={() => jumpTo('bp-business-type')} className="font-semibold text-indigo hover:text-indigo-hover">Choose your business type</button> above to add your services or products.
          </p>
        )}
        <OffersEditor projectId={projectId} offers={editableProfile.offers} />
      </Section>

      <Section id="contact" title="Contact and location" description="Optional. Used when a post mentions how to reach you." open={open.contact} onToggle={() => setOpen((o) => ({ ...o, contact: !o.contact }))}>
        <div className="grid grid-cols-1 gap-5 @min-[700px]/main:grid-cols-2">
          {textField('phone', { type: 'tel' })}
          {textField('website', { type: 'url', placeholder: 'https://' })}
          {textField('location', { hint: 'Where the business is, as you want posts to say it. For example: Nashik, Maharashtra' })}
          {textField('serviceArea', { hint: 'The places you serve, separated by commas' })}
        </div>
      </Section>

      <Section id="social-ai-view" title="How Social AI sees your business" description="Read-only. Only values Social AI has, with where each one comes from." open={open['social-ai-view']} onToggle={() => setOpen((o) => ({ ...o, 'social-ai-view': !o['social-ai-view'] }))}>
        <ResolvedBusinessFacts resolvedProfile={resolvedProfile} missing={missingEssentialsSentence(list)} onJump={() => jumpTo(list.find((e) => !e.done)?.href || '#essentials')} />
        <DataSources googleStatus={googleStatus} meta={resolvedProfile.meta} />
      </Section>

      {/* one Save for the profile fields; services, products and the business type save on their own */}
      <div className="sticky bottom-3 z-10 flex flex-col gap-2 rounded-card border border-line bg-card px-[18px] py-3 shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between" data-testid="profile-save-bar">
        <p className="text-sm" role="status" aria-live="polite">
          {mutation.isPending ? <span className="text-text-soft">Saving…</span>
            : saveError ? <span className="font-semibold text-poor-ink" data-testid="profile-save-error">{saveError}</span>
              : dirty ? <span className="font-semibold text-fair-ink">You have unsaved changes.</span>
                : justSaved ? <span className="font-semibold text-good-ink" data-testid="profile-saved">Changes saved.</span>
                  : <span className="text-text-faint">All changes saved.</span>}
        </p>
        <Button type="button" size="lg" onClick={save} disabled={!dirty || mutation.isPending} data-testid="profile-save">
          {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {mutation.isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </div>
  )
}

/** Where the data came from, in one read-only line, with the way to manage the connection (in Connect Accounts). */
function DataSources({ googleStatus, meta }) {
  const usable = !!meta?.hasGoogleBusinessProfile
  const syncedAt = formatDateTime(meta?.lastGoogleSyncAt)
  return (
    <p className="mt-3 text-xs text-text-faint" data-testid="data-sources">
      Order of priority: <span className="font-semibold text-text-soft">your own values</span>, then <span className="font-semibold text-text-soft">Google Business Profile</span> ({usable ? `${googleConnectionLabel(googleStatus)}${syncedAt ? `, last synced ${syncedAt}` : ''}` : googleConnectionLabel(googleStatus)}), then your <span className="font-semibold text-text-soft">project and website</span>. Your values never change your Google Business Profile. Manage Google in{' '}
      <Link href="/app/social-media/connect-accounts" className="font-semibold text-indigo hover:text-indigo-hover">Connect Accounts</Link>.
    </p>
  )
}

export function BusinessProfileScreen() {
  const { activeProjectId } = useProject()
  const query = useSocialBusinessProfile(activeProjectId)
  return (
    <SocialBusinessProfileBoundary projectId={activeProjectId} query={query}>
      {({ resolvedProfile, editableProfile, googleStatus }) => (
        <BusinessProfileForm key={activeProjectId} projectId={activeProjectId} resolvedProfile={resolvedProfile} editableProfile={editableProfile} googleStatus={googleStatus} />
      )}
    </SocialBusinessProfileBoundary>
  )
}

export default BusinessProfileScreen
