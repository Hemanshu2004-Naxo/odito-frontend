"use client"

import { useRef, useState } from 'react'
import { Loader2, Sparkles, Layers, ImagePlus, X } from 'lucide-react'
import { useSocialAIDesign, useGenerateSocialAIDesign } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { DESIGN_NOTE_TEXT } from '@/lib/socialMedia/studio'
import { REFERENCE_TYPES, referenceProblem, readAsDataUrl } from '@/lib/socialMedia/referenceImage'

/**
 * "Generate design" / "Regenerate design" for an approved post. Everything shown is the server's: whether it is offered
 * (post.canGenerateDesign, from the approval state), the generating state (polled only while the server says so - no
 * percentages), the failure message, and the FORMAT (GET /status -> designFormat).
 *
 * Format: a Single image / Carousel switch. Its default is the server's rule (the calendar plan, else the caption's list); the
 * request carries `format` only once the person flips the switch, so every Generate / Regenerate is decided again on the server
 * (never inherited from the previous version). A carousel the caption cannot be split into is never quietly made as one image:
 * the server's question is shown ("Make a single image or edit the caption?").
 *
 * A post planned as a carousel whose current design is one image (made before formats were followed) shows a "Planned as
 * carousel" badge and a "Regenerate as carousel" button. Nothing is changed until the person clicks it.
 *
 * Once the CURRENT design came from a generation, its concept is shown in plain words (the big idea), with notes about the real
 * assets it could and could not use.
 */
const CREATIVE_NOTES = DESIGN_NOTE_TEXT
const FORMAT_CODES = new Set(['CAROUSEL_NEEDS_POINTS', 'CAROUSEL_UNAVAILABLE'])
// the server's own wording (designFormat.js FORMAT_MESSAGES.CHOSEN_NO_POINTS), for a carousel the person picked
const CHOSEN_NO_POINTS = 'This caption has no clear points to split into carousel slides. Make a single image or edit the caption?'

const SOURCE_TEXT = {
  plan: (f) => (f.plannedFormat === 'carousel' ? 'Planned as a carousel in your content calendar.' : 'Planned as a single image in your content calendar.'),
  caption: (f) => (f.recommended === 'carousel' ? `Your caption lists ${f.carousel.points} points: one slide each.` : 'Your caption has no list, so a single image.'),
}


function focusCaption() {
  const el = typeof document !== 'undefined' ? document.querySelector('[data-testid="caption-input"]') : null
  if (el) { el.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); el.focus?.() }
}

export function DesignGenerateControl({ projectId, post }) {
  const hasMedia = post.media.length > 0
  const state = post.approval.state
  const replaceApproved = state === 'design_approved' && hasMedia
  const design = useSocialAIDesign(projectId, post.id, { enabled: post.canGenerateDesign })
  const generate = useGenerateSocialAIDesign(projectId, post.id)
  const startInFlight = useRef(false)
  const [startedId, setStartedId] = useState(null)
  const [choice, setChoice] = useState(null) // null = follow the server's rule
  const [askDismissed, setAskDismissed] = useState(false)
  const [describing, setDescribing] = useState(false) // Regenerate design: the "describe what you want" box is open
  const [request, setRequest] = useState('')
  const [reference, setReference] = useState(null) // { dataUrl, name } - the design the person wants the new one to look like
  const [referenceError, setReferenceError] = useState(null)
  const [startOver, setStartOver] = useState(false) // a design built from a reference: start over without it (else a change EDITS it)
  const fileInput = useRef(null)

  const data = design.data
  const fmt = data?.designFormat || null
  const serverGenerating = data?.status === 'generating'
  const busy = generate.isPending || serverGenerating
  const failed = data?.status === 'failed' && data.generation?.id === startedId ? data.generation.failure : null
  const creative = data?.status === 'ready' && data.generation?.designVersion === post.approval.designVersion ? data.generation.creative : null
  // the person's own description of the current design (Regenerate design) and what Odito changed for it
  const asked = data?.status === 'ready' && (data.generation?.request?.text || data.generation?.request?.referenceUrl) ? data.generation.request : null
  const startError = generate.isError ? describeApiError(generate.error, 'Could not start the design generation.') : null
  const formatQuestion = startError && FORMAT_CODES.has(startError.code) ? startError.message : null

  const selected = choice || fmt?.recommended || 'single'
  const carouselAvailable = fmt ? fmt.carousel.available : true
  // the question is asked BEFORE a click when the selected carousel cannot be made (the server would refuse it anyway)
  const askNow = !askDismissed && fmt && selected === 'carousel' && !fmt.carousel.allowed
    ? (!choice && fmt.needsChoice ? fmt.message : CHOSEN_NO_POINTS)
    : null
  const question = formatQuestion || askNow

  if (!post.canGenerateDesign) return null

  function start(format, instruction = null, referenceImage = null, dropReference = false) {
    // synchronous guard: a fast double-click cannot send two requests before React re-renders the disabled button
    if (startInFlight.current || busy) return
    startInFlight.current = true
    // a reference image always makes ONE poster drawn from it (the server forces a single image too)
    const fmtToSend = referenceImage ? 'single' : format
    generate.mutate({ contentVersion: post.approval.contentVersion, replaceApproved, ...(fmtToSend ? { format: fmtToSend } : {}), ...(instruction ? { instruction } : {}), ...(referenceImage ? { referenceImage } : {}), ...(dropReference ? { dropReference: true } : {}) }, {
      onSuccess: (res) => { setStartedId(res?.data?.generation?.id || null); setDescribing(false); setRequest(''); setReference(null); setStartOver(false) },
      onSettled: () => { startInFlight.current = false },
    })
  }
  // a first design starts at once; Regenerate design first asks what the person wants (they may leave it empty)
  const handleClick = () => (hasMedia ? setDescribing(true) : start(choice))
  // the CURRENT design was built from a reference (the server edits it on a change, unless the person starts over)
  const currentFromReference = !!asked?.referenceUrl
  const editsCurrent = currentFromReference && !reference && !startOver
  const sendRequest = () => start(editsCurrent ? 'single' : choice, request.trim() || null, reference?.dataUrl || null, currentFromReference && startOver && !reference)
  async function pickReference(file) {
    setReferenceError(null)
    if (!file) return
    const problem = referenceProblem(file)
    if (problem) { setReferenceError(problem); return }
    try { setReference({ dataUrl: await readAsDataUrl(file), name: file.name }) } catch { setReferenceError('That file could not be read.') }
  }
  const cancelRequest = () => { setDescribing(false); setRequest(''); setReference(null); setReferenceError(null); setStartOver(false) }
  const pick = (f) => { setChoice(f); setAskDismissed(false); generate.reset?.() }

  return (
    <div className="mt-4" data-testid="design-generate">
      {fmt?.mismatch && !busy && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-control border border-fair-border bg-fair-surface px-3 py-2 text-sm text-fair-ink" data-testid="format-mismatch">
          <span className="inline-flex items-center gap-2">
            <span className="rounded-full border border-fair-border bg-card px-2 py-0.5 text-xs font-semibold" data-testid="planned-carousel-badge">Planned as carousel</span>
            The current design is a single image.
          </span>
          {carouselAvailable && fmt.carousel.allowed && (
            <button type="button" onClick={() => { setChoice('carousel'); start('carousel') }} data-testid="regenerate-as-carousel" className="rounded-md bg-ink px-2.5 py-1 text-xs font-semibold text-white hover:bg-ink-hover">Regenerate as carousel</button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Design format" className="inline-flex rounded-control border border-line bg-surface-subtle p-0.5 text-xs font-semibold" data-testid="design-format-switch">
          {[['single', 'Single image'], ['carousel', 'Carousel']].map(([id, label]) => {
            const on = selected === id
            const disabled = busy || (id === 'carousel' && !carouselAvailable)
            return (
              <button key={id} type="button" role="radio" aria-checked={on} disabled={disabled} onClick={() => pick(id)} data-testid={`design-format-${id}`}
                title={id === 'carousel' && !carouselAvailable ? 'Carousels can\'t be made for posts with real product photos yet.' : undefined}
                className={`rounded-md px-3 py-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'bg-card text-indigo ' : 'text-text-soft hover:text-foreground'}`}>
                {id === 'carousel' && <Layers className="mr-1 inline h-3.5 w-3.5" />}{label}
              </button>
            )
          })}
        </div>
        <button
          type="button"
          onClick={handleClick}
          disabled={busy || !!question || describing}
          data-testid="generate-design-button"
          className="inline-flex shrink-0 items-center gap-2 rounded-control bg-ink px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink-hover  disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {busy ? 'Generating…' : hasMedia ? 'Regenerate design' : 'Generate design'}
        </button>
      </div>
      <p className="mt-2 text-xs text-text-faint" data-testid="design-format-source">
        {choice ? (choice === 'carousel' ? 'You chose a carousel: a hook slide, one slide per point and a call-to-action slide.' : 'You chose a single image.') : fmt && SOURCE_TEXT[fmt.source] ? SOURCE_TEXT[fmt.source](fmt) : null}
        {' '}
        {replaceApproved
          ? 'Generating a new design sends this post back to design review.'
          : hasMedia ? 'Not right? Generate a new version, or upload your own.' : 'Odito designs it from the approved caption, your content plan and your brand.'}
      </p>

      {describing && !busy && (
        <div className="mt-3 rounded-control border border-line bg-surface-subtle p-3" data-testid="design-request">
          <label htmlFor={`design-request-${post.id}`} className="text-sm font-semibold text-foreground">What should the new design look like?</label>
          <p className="mt-0.5 text-xs text-text-faint">Describe the picture in your own words: objects, colours, mood, style. The approved words on the image stay the same. Leave it empty for a fresh idea.</p>
          <textarea
            id={`design-request-${post.id}`}
            rows={3}
            maxLength={1000}
            autoFocus
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) sendRequest(); if (e.key === 'Escape') cancelRequest() }}
            placeholder="e.g. A laptop screen showing a link highlighted in green, warm office light, brand blue accents"
            data-testid="design-request-input"
            className="mt-2 w-full rounded-control border border-line bg-card px-3 py-2 text-sm text-foreground focus:border-indigo focus:outline-none"
          />
          <span className="mt-1 block text-right text-xs text-text-faint">{request.length}/1000</span>

          {currentFromReference && !reference && (
            <div className="mt-2 rounded-control border border-info-border bg-indigo-surface px-3 py-2 text-xs text-text-soft" data-testid="design-edits-current">
              {startOver
                ? 'Starting over: Odito makes a new design without your reference image.'
                : 'Your change will be made to the current design (built from your reference). Its layout, style and words stay the same.'}
              <label className="mt-1.5 flex items-center gap-2 font-semibold text-foreground">
                <input type="checkbox" checked={startOver} onChange={(e) => setStartOver(e.target.checked)} data-testid="design-start-over" />
                Start over without my reference
              </label>
            </div>
          )}

          <div className="mt-2" data-testid="design-reference">
            <p className="text-sm font-semibold text-foreground">Reference image <span className="font-normal text-text-faint">(optional)</span></p>
            <p className="mt-0.5 text-xs text-text-faint">Upload a design you like. The new design copies its layout, style and colours and uses this post&apos;s own words. Your logo is added. It always makes a single image.</p>
            <input ref={fileInput} type="file" accept={REFERENCE_TYPES.join(',')} className="sr-only" data-testid="design-reference-input"
              onChange={(e) => { pickReference(e.target.files?.[0]); e.target.value = '' }} />
            {reference ? (
              <div className="mt-2 flex items-center gap-3 rounded-control border border-line bg-card p-2" data-testid="design-reference-preview">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={reference.dataUrl} alt="Your reference design" className="h-20 w-16 rounded-md object-cover" />
                <span className="min-w-0 flex-1 truncate text-sm text-text-soft">{reference.name}</span>
                <button type="button" onClick={() => fileInput.current?.click()} className="rounded-control border border-line px-2.5 py-1 text-xs font-semibold text-text-soft hover:bg-surface-subtle">Change</button>
                <button type="button" onClick={() => setReference(null)} aria-label="Remove the reference image" data-testid="design-reference-remove" className="rounded-control p-1 text-text-faint hover:bg-surface-subtle hover:text-foreground"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <button type="button" onClick={() => fileInput.current?.click()} data-testid="design-reference-pick"
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pickReference(e.dataTransfer.files?.[0]) }}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-control border border-dashed border-line bg-card px-3 py-3 text-sm font-semibold text-text-soft hover:border-indigo hover:text-indigo">
                <ImagePlus className="h-4 w-4" />Upload a reference image (JPG, PNG, WebP, up to 10 MB)
              </button>
            )}
            {referenceError && <p role="alert" className="mt-1 text-xs text-poor-ink" data-testid="design-reference-error">{referenceError}</p>}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            <div className="flex gap-2">
              <button type="button" onClick={cancelRequest} data-testid="design-request-cancel" className="rounded-control border border-line bg-card px-3 py-1.5 text-sm font-semibold text-text-soft hover:bg-surface-subtle">Cancel</button>
              <button type="button" onClick={sendRequest} disabled={generate.isPending} data-testid="design-request-send" className="inline-flex items-center gap-2 rounded-control bg-ink px-3 py-1.5 text-sm font-semibold text-white hover:bg-ink-hover disabled:opacity-60">
                <Sparkles className="h-4 w-4" />{reference ? 'Generate from my reference' : editsCurrent ? 'Apply my change' : request.trim() ? 'Generate with my description' : 'Generate a new idea'}
              </button>
            </div>
          </div>
        </div>
      )}

      {question && !busy && (
        <div role="alertdialog" aria-label="Carousel can't be made" className="mt-3 rounded-control border border-fair-border bg-fair-surface px-3 py-2.5 text-sm text-fair-ink" data-testid="format-question">
          <p>{question}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => { setChoice('single'); setAskDismissed(true); generate.reset?.(); start('single') }} data-testid="format-question-single" className="rounded-md bg-ink px-2.5 py-1 text-xs font-semibold text-white hover:bg-ink-hover">Make a single image</button>
            <button type="button" onClick={() => { setAskDismissed(true); generate.reset?.(); focusCaption() }} data-testid="format-question-edit" className="rounded-md border border-fair-border bg-card px-2.5 py-1 text-xs font-semibold text-fair-ink hover:bg-fair-surface">Edit the caption</button>
          </div>
        </div>
      )}

      {serverGenerating && (
        <p role="status" data-testid="design-generating" className="mt-3 rounded-control border border-info-border bg-indigo-surface px-3 py-2 text-sm text-text-soft">
          {data?.generation?.mode === 'studio' || selected === 'carousel'
            ? 'Making your carousel on the server (the hook slide first, then every other slide). This takes a few minutes, and you can leave this page - it will be in Design review when it is done.'
            : 'Drawing your design on the server. This usually takes under a minute, and you can leave this page - it will be in Design review when it is done.'}
        </p>
      )}
      {creative && (
        <div className="mt-3 rounded-control border border-line bg-surface-subtle px-3 py-2 text-sm text-text-soft" data-testid="design-creative">
          <p>
            <span className="font-semibold text-foreground" data-testid="design-concept">{creative.concept?.bigIdea || creative.label}</span>
            {creative.referencePhotos ? ' · built on your product photo' : ''}{creative.logoApplied ? ' · your logo added' : ''}
          </p>
          {creative.fallback && <p role="status" className="mt-1 rounded-md border border-fair-border bg-fair-surface px-2 py-1.5 text-xs text-fair-ink" data-testid="design-fallback">{creative.fallback.message}</p>}
          {(creative.notes || []).filter((n) => CREATIVE_NOTES[n]).map((n) => <p key={n} className="mt-1 text-xs text-text-faint" data-testid={`design-note-${n}`}>{CREATIVE_NOTES[n]}</p>)}
        </div>
      )}
      {asked && !busy && (
        <div className="mt-3 rounded-control border border-line bg-surface-subtle px-3 py-2 text-sm text-text-soft" data-testid="design-request-applied">
          <div className="flex gap-3">
            {asked.referenceUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={asked.referenceUrl} alt="The reference design you uploaded" className="h-20 w-16 shrink-0 rounded-md border border-line object-cover" data-testid="design-request-reference" />
            )}
            <div className="min-w-0">
              {asked.text && <p><span className="font-semibold text-foreground">Your description:</span> {asked.text}</p>}
              {asked.referenceUrl && !asked.text && <p><span className="font-semibold text-foreground">Your reference image</span></p>}
              {asked.summary && <p className="mt-1 text-xs text-text-faint" data-testid="design-request-summary">What changed: {asked.summary}</p>}
            </div>
          </div>
        </div>
      )}
      {failed && <p role="alert" data-testid="design-failed" className="mt-3 rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink">{failed.message} Nothing was changed.</p>}
      {startError && !formatQuestion && <p role="alert" data-testid="design-start-error" className="mt-3 rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink">{startError.message}</p>}
    </div>
  )
}

export default DesignGenerateControl
