"use client"

import { useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight, ImagePlus, Loader2, RefreshCw, Sparkles, Trash2, X } from 'lucide-react'
import { CarouselPreview } from './CarouselPreview'
import { DesignProgress } from './DesignProgress'
import { ConfirmActionDialog } from '@/components/social-media/ConfirmActionDialog'
import { useDesignSlides, useSlideRegenerate, useSlideReorder, useSlideDelete } from '@/hooks/useSocialMediaAI'
import { trackDesignJob, SLIDE_LABEL } from '@/lib/socialMedia/designJobs'
import { studioErrorMessage } from '@/lib/socialMedia/studio'
import { REFERENCE_TYPES, referenceProblem, readAsDataUrl } from '@/lib/socialMedia/referenceImage'

export const MIN_SLIDES = 2

/**
 * A post's carousel with per-slide controls: the "needs attention" badge with the quality check's reason, "Regenerate this slide", move
 * left / right and delete (at least 2 slides stay). Every change is a NEW design version made by the server - an approved carousel goes back
 * to Design Review, which the panel says before the change. `media` is the post's ordered media (the fallback when the slides' metadata is
 * not available, e.g. images uploaded by hand: then it is a plain preview without controls).
 */
export function CarouselSlidesPanel({ projectId, publicationId, media, versions, approvalState, canEdit = true, onNotice = null, wide = false, children = null }) {
  const slidesQuery = useDesignSlides(projectId, publicationId)
  const regenerate = useSlideRegenerate(projectId, publicationId)
  const reorder = useSlideReorder(projectId, publicationId)
  const remove = useSlideDelete(projectId, publicationId)
  const [index, setIndex] = useState(0)
  const [confirm, setConfirm] = useState(null)
  const [error, setError] = useState(null)
  const [describing, setDescribing] = useState(false) // Regenerate this slide: the "describe what you want" box is open
  const [request, setRequest] = useState('')
  const [reference, setReference] = useState(null) // { dataUrl, name } - an image the slide's new picture should follow
  const [referenceError, setReferenceError] = useState(null)
  const fileInput = useRef(null)

  const generation = slidesQuery.data?.generation || null
  const inPost = (generation?.slides || []).filter((s) => s.inPost)
  // the slide metadata belongs to these images only when EVERY image has its slide: the post list and the slides are separate queries, so
  // right after a new design version one can still show the previous version's images (same count, other URLs)
  const known = !!generation && inPost.length === media.length && media.every((m) => inPost.some((x) => x.url === m.url))
  // the post's media order is the truth; the slide metadata decorates it
  const slides = media.map((m, i) => {
    const s = known ? inPost.find((x) => x.url === m.url) : null
    return { key: s?.key || `m${i}`, url: m.url, label: s?.headline || null, needsAttention: !!s?.qc?.needsAttention, meta: s }
  })
  const current = slides[Math.min(index, slides.length - 1)] || null
  const busy = !!(slidesQuery.data?.busy || generation?.active || regenerate.isPending || reorder.isPending || remove.isPending)
  const approved = approvalState === 'design_approved'
  const base = { contentVersion: versions?.contentVersion, designVersion: versions?.designVersion }

  async function act(fn, success) {
    setError(null)
    try { await fn(); if (success) onNotice?.(success, 'success') } catch (e) { setError(studioErrorMessage(e).message) }
  }
  const guarded = (run, what) => (approved ? setConfirm({ run, what }) : run())

  // Regenerate this slide first asks what the person wants; an empty box makes a fresh picture as before
  const doRegenerate = () => { setRequest(''); setReference(null); setReferenceError(null); setDescribing(true) }
  const closeRequest = () => { setDescribing(false); setReference(null); setReferenceError(null) }
  async function pickReference(file) {
    setReferenceError(null)
    if (!file) return
    const problem = referenceProblem(file)
    if (problem) { setReferenceError(problem); return }
    try { setReference({ dataUrl: await readAsDataUrl(file), name: file.name }) } catch { setReferenceError('That file could not be read.') }
  }
  const sendRegenerate = () => {
    const instruction = request.trim() || null
    const referenceImage = reference?.dataUrl || null
    setDescribing(false)
    guarded(() => act(async () => {
      await regenerate.mutateAsync({ ...base, slideKey: current.key, ...(instruction ? { instruction } : {}), ...(referenceImage ? { referenceImage } : {}) })
      setRequest('')
      setReference(null)
      trackDesignJob({ projectId, publicationId, label: `Slide ${index + 1}` })
    }, `Regenerating slide ${index + 1}…`), 'regenerate this slide')
  }
  const doMove = (dir) => guarded(() => act(async () => {
    const order = slides.map((s) => s.key)
    const j = index + dir
    ;[order[index], order[j]] = [order[j], order[index]]
    await reorder.mutateAsync({ ...base, order })
    setIndex(j)
  }, 'Slide order saved.'), 'change the slide order')
  const doDelete = () => setConfirm({ destructive: true, what: 'delete', run: () => act(async () => { await remove.mutateAsync({ ...base, slideKey: current.key }); setIndex(Math.max(0, index - 1)) }, 'Slide removed.') })

  const attention = current?.meta?.qc?.needsAttention
  const regenerating = generation?.active && generation?.phase === 'slide'

  return (
    // wide = a full-width band: the slides on the left, everything you do with them on the right
    <div className={wide ? 'grid grid-cols-1 items-start gap-5 @min-[900px]/main:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : 'space-y-3'} data-testid="carousel-slides-panel">
      <CarouselPreview slides={slides} index={index} onIndexChange={setIndex} />

      <div className={wide ? 'flex min-w-0 flex-col gap-3' : 'contents'}>
      {regenerating && <DesignProgress generation={generation} title={`Regenerating slide ${(inPost.findIndex((s) => s.key === generation.slideKey) + 1) || ''}`} />}

      {current && known && (
        <div className="rounded-tile border border-line bg-surface-subtle p-3" data-testid="slide-controls" data-slide={current.key}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              Slide {index + 1} · {current.meta?.kind === 'point' ? `Point ${SLIDE_LABEL(current.meta)}` : SLIDE_LABEL(current.meta)}
              {current.meta?.qc?.score != null && <span className="ml-2 font-normal text-text-faint">QC {current.meta.qc.score}/10</span>}
            </p>
            {canEdit && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={doRegenerate} disabled={busy || describing} data-testid="slide-regenerate" className="inline-flex items-center gap-1.5 rounded-control bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60">
                  {regenerate.isPending || regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden />}Regenerate this slide
                </button>
                <button type="button" onClick={() => doMove(-1)} disabled={busy || index === 0} aria-label="Move slide left" data-testid="slide-move-left" className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-line bg-card text-text-soft hover:bg-surface-subtle disabled:opacity-40"><ArrowLeft className="h-4 w-4" aria-hidden /></button>
                <button type="button" onClick={() => doMove(1)} disabled={busy || index === slides.length - 1} aria-label="Move slide right" data-testid="slide-move-right" className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-line bg-card text-text-soft hover:bg-surface-subtle disabled:opacity-40"><ArrowRight className="h-4 w-4" aria-hidden /></button>
                <button type="button" onClick={doDelete} disabled={busy || slides.length <= MIN_SLIDES} title={slides.length <= MIN_SLIDES ? `A carousel keeps at least ${MIN_SLIDES} slides` : undefined} aria-label="Delete slide" data-testid="slide-delete" className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-poor-border bg-card text-poor-ink hover:bg-poor-surface disabled:opacity-40"><Trash2 className="h-4 w-4" aria-hidden /></button>
              </div>
            )}
          </div>
          {describing && !busy && (
            <div className="mt-2 rounded-control border border-line bg-card p-3" data-testid="slide-request">
              <label htmlFor={`slide-request-${current.key}`} className="text-sm font-semibold text-foreground">What should slide {index + 1} show?</label>
              <p className="mt-0.5 text-xs text-text-faint">Describe the picture in your own words. The words on the slide stay the same. Leave it empty for a fresh picture.</p>
              <textarea
                id={`slide-request-${current.key}`}
                rows={3}
                maxLength={1000}
                autoFocus
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) sendRegenerate(); if (e.key === 'Escape') closeRequest() }}
                placeholder="e.g. A laptop on a bright desk with a browser showing a website, magnifier resting on the desk"
                data-testid="slide-request-input"
                className="mt-2 w-full rounded-control border border-line bg-card px-3 py-2 text-sm text-foreground focus:border-indigo focus:outline-none"
              />
              <span className="mt-1 block text-right text-xs text-text-faint">{request.length}/1000</span>
              <div className="mt-1" data-testid="slide-reference">
                <p className="text-sm font-semibold text-foreground">Reference image <span className="font-normal text-text-faint">(optional)</span></p>
                <p className="mt-0.5 text-xs text-text-faint">Upload a picture you like. The slide&apos;s new picture follows it and keeps the style of the other slides. The words on the slide stay the same.</p>
                <input ref={fileInput} type="file" accept={REFERENCE_TYPES.join(',')} className="sr-only" data-testid="slide-reference-input"
                  onChange={(e) => { pickReference(e.target.files?.[0]); e.target.value = '' }} />
                {reference ? (
                  <div className="mt-2 flex items-center gap-3 rounded-control border border-line bg-surface-subtle p-2" data-testid="slide-reference-preview">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL preview */}
                    <img src={reference.dataUrl} alt="Your reference for this slide" className="h-16 w-14 rounded-md object-cover" />
                    <span className="min-w-0 flex-1 truncate text-sm text-text-soft">{reference.name}</span>
                    <button type="button" onClick={() => fileInput.current?.click()} className="rounded-control border border-line bg-card px-2.5 py-1 text-xs font-semibold text-text-soft hover:bg-surface-subtle">Change</button>
                    <button type="button" onClick={() => setReference(null)} aria-label="Remove the reference image" data-testid="slide-reference-remove" className="rounded-control p-1 text-text-faint hover:bg-card hover:text-foreground"><X className="h-4 w-4" /></button>
                  </div>
                ) : (
                  <button type="button" onClick={() => fileInput.current?.click()} data-testid="slide-reference-pick"
                    onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pickReference(e.dataTransfer.files?.[0]) }}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-control border border-dashed border-line bg-card px-3 py-2.5 text-xs font-semibold text-text-soft hover:border-indigo hover:text-indigo">
                    <ImagePlus className="h-4 w-4" />Upload a reference image (JPG, PNG, WebP, up to 10 MB)
                  </button>
                )}
                {referenceError && <p role="alert" className="mt-1 text-xs text-poor-ink" data-testid="slide-reference-error">{referenceError}</p>}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                <div className="flex gap-2">
                  <button type="button" onClick={closeRequest} data-testid="slide-request-cancel" className="rounded-control border border-line bg-card px-3 py-1.5 text-xs font-semibold text-text-soft hover:bg-surface-subtle">Cancel</button>
                  <button type="button" onClick={sendRegenerate} data-testid="slide-request-send" className="inline-flex items-center gap-1.5 rounded-control bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-ink-hover">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden />{reference ? 'Regenerate from my reference' : request.trim() ? 'Regenerate with my description' : 'Regenerate with a fresh picture'}
                  </button>
                </div>
              </div>
            </div>
          )}
          {attention && (
            <div className="mt-2 rounded-control border border-fair-border bg-fair-surface px-3 py-2 text-sm text-fair-ink" data-testid="slide-needs-attention">
              <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-4 w-4" aria-hidden />Needs attention · QC {attention.score ?? '—'}/10</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">{attention.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          )}
          {approved && canEdit && <p className="mt-2 text-xs text-text-faint">This carousel is approved. Changing any slide sends it back to design review.</p>}
        </div>
      )}
      {error && <p role="alert" className="rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink">{error}</p>}
      {children}
      </div>

      <ConfirmActionDialog
        open={!!confirm}
        onOpenChange={(o) => { if (!o) setConfirm(null) }}
        title={confirm?.destructive ? `Delete slide ${index + 1}?` : 'Change the approved carousel?'}
        description={confirm?.destructive
          ? `The slide is removed from the post${approved ? ' and the carousel goes back to design review' : ''}. ${slides.length - 1} slides stay.`
          : `To ${confirm?.what}, Odito makes a new design version: the carousel goes back to design review and needs approval again.`}
        confirmLabel={confirm?.destructive ? 'Delete slide' : 'Continue'}
        cancelLabel="Cancel"
        destructive={!!confirm?.destructive}
        onConfirm={() => { const next = confirm; setConfirm(null); next?.run() }}
      />
    </div>
  )
}

export default CarouselSlidesPanel
