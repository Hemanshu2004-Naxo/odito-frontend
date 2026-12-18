"use client"

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, AlertTriangle, Maximize2 } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'

/**
 * A carousel shown the way it will be posted: one slide at a time (whole, never cropped), arrows, dots, "3 / 7", and the slide ORDER as a
 * numbered strip of thumbnails. A slide that needs attention carries an amber mark. Click the slide to see it full size.
 * `slides` = [{ key, url, label?, needsAttention? }] in the post's order; `index` / `onIndexChange` let a parent put controls under it.
 */
export function CarouselPreview({ slides, index: controlled = null, onIndexChange = null, maxHeightClass = 'max-h-[460px]' }) {
  const [own, setOwn] = useState(0)
  const [open, setOpen] = useState(false)
  const count = slides.length
  const index = Math.min(Math.max(0, controlled ?? own), Math.max(0, count - 1))
  const go = (i) => { const next = (i + count) % count; if (onIndexChange) onIndexChange(next); else setOwn(next) }
  useEffect(() => { if (controlled == null && own >= count) setOwn(0) }, [count, controlled, own])
  if (!count) return null
  const slide = slides[index]

  return (
    <div className="space-y-3" data-testid="carousel-preview" data-count={count} data-index={index}>
      {/* the slide count and the attention mark sit ABOVE the slide, never on it (a poster's logo and counter are in its top corners) */}
      <div className="flex min-h-[26px] items-center justify-between gap-2">
        {slide.needsAttention
          ? <span className="inline-flex items-center gap-1 rounded-full bg-fair px-2.5 py-1 text-xs font-bold text-foreground" data-testid="carousel-attention"><AlertTriangle className="h-3.5 w-3.5" aria-hidden />Needs attention</span>
          : <span />}
        <span className="rounded-full bg-track px-2.5 py-1 text-xs font-bold text-text-soft" data-testid="carousel-count">{index + 1} / {count}</span>
      </div>
      <div
        className="relative flex items-center justify-center overflow-hidden rounded-tile bg-track"
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={`Slide ${index + 1} of ${count}`}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(index - 1); if (e.key === 'ArrowRight') go(index + 1) }}
      >
        <button type="button" onClick={() => setOpen(true)} className="group relative block cursor-zoom-in focus:outline-none" aria-label="View slide full size" data-testid="carousel-open">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.url} alt={`Slide ${index + 1}${slide.label ? `: ${slide.label}` : ''}`} data-testid="carousel-image" className={`block h-auto w-auto max-w-full object-contain ${maxHeightClass}`} />
          <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-ink/70 px-2 py-1 text-xs font-semibold text-white opacity-90"><Maximize2 className="h-3.5 w-3.5" aria-hidden />Enlarge</span>
        </button>
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(index - 1)} aria-label="Previous slide" data-testid="carousel-prev" className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-foreground shadow-md ring-1 ring-line hover:bg-card focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40">
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button type="button" onClick={() => go(index + 1)} aria-label="Next slide" data-testid="carousel-next" className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-foreground shadow-md ring-1 ring-line hover:bg-card focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40">
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex justify-center gap-1.5" data-testid="carousel-dots">
          {slides.map((s, i) => (
            <button key={s.key} type="button" onClick={() => go(i)} aria-label={`Go to slide ${i + 1}`} aria-current={i === index ? 'true' : undefined}
              className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-ink' : s.needsAttention ? 'w-2 bg-fair' : 'w-2 bg-line-strong hover:bg-line-strong'}`} />
          ))}
        </div>
      )}

      {count > 1 && (
        <ol className="flex flex-wrap justify-center gap-1.5" data-testid="carousel-order" aria-label="Slide order">
          {slides.map((s, i) => (
            <li key={s.key} className="shrink-0">
              <button type="button" onClick={() => go(i)} aria-label={`Slide ${i + 1}${s.label ? `, ${s.label}` : ''}`}
                className={`relative block overflow-hidden rounded-control border-2 ${i === index ? 'border-indigo' : s.needsAttention ? 'border-fair' : 'border-transparent'} focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.url} alt="" width={48} height={60} loading="lazy" decoding="async" className="h-[60px] w-12 object-cover" />
                <span className="absolute bottom-0.5 left-0.5 rounded bg-ink/80 px-1 text-[10px] font-bold text-white">{i + 1}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[95vh] w-[calc(100vw-1.5rem)] max-w-[1100px] flex-col items-center gap-3 border-line bg-card p-3 sm:p-4" data-testid="carousel-dialog">
          <DialogTitle className="sr-only">Slide {index + 1} of {count}</DialogTitle>
          <DialogDescription className="sr-only">The slide at full size.</DialogDescription>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.url} alt={`Slide ${index + 1}`} className="block h-auto max-h-[85vh] w-auto max-w-full rounded-control object-contain" />
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default CarouselPreview
