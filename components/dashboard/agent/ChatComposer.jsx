"use client"

import { forwardRef, useId } from 'react'
import { ArrowUp, Loader2, Square } from 'lucide-react'

export const CUSTOM_MAX = 1000
export const FIX_TEXT = 'Fix my most important SEO issues'

/**
 * The message box (design: home = large card with toolbar; chat = slim sticky box). Text typed here becomes a custom
 * run; the "Fix my most important SEO issues" suggestion (exact text) starts the server-written fix task instead.
 * While the agent works (`working`) Send is a Stop button; the next message can be typed meanwhile.
 * Enter sends, Shift+Enter is a new line. Attach is not offered (the agent cannot read files).
 */
const ChatComposer = forwardRef(function ChatComposer({
  variant = 'home', value, onChange, onSend, sending = false, disabledReason = null, error = null,
  maxProposals, onMaxProposals, uses = [], working = false, onStop = null, stopping = false,
}, ref) {
  const id = useId()
  const trimmed = value.trim()
  const isFix = trimmed === FIX_TEXT
  // Any non-blank message can be sent: "Hi", "ok" and "yes" are normal chat messages.
  const tooShort = !isFix && trimmed.length === 0
  const tooLong = value.length > CUSTOM_MAX
  const canSend = !disabledReason && !sending && !tooShort && !tooLong
  const send = (e) => { e?.preventDefault(); if (canSend) onSend() }
  const onKeyDown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) send(e) }
  const nearLimit = value.length > CUSTOM_MAX - 150

  const sendBtn = (size) => (working ? (
    <button
      type="button" aria-label="Stop" title="Stop" onClick={() => onStop?.()} disabled={!onStop || stopping}
      className={`flex flex-none items-center justify-center rounded-full bg-ink text-on-ink transition-opacity focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 disabled:opacity-50 ${size}`}
    >
      <Square className="size-[13px] fill-current" aria-hidden="true" />
    </button>
  ) : (
    <button
      type="submit"
      aria-label={sending ? 'Starting' : 'Send'}
      disabled={!canSend}
      className={`flex flex-none items-center justify-center rounded-full text-on-mint transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 disabled:cursor-not-allowed ${size} ${canSend ? 'bg-mint' : 'bg-line'}`}
    >
      {sending ? <Loader2 className="size-[17px] animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ArrowUp className="size-[18px]" strokeWidth={2.6} aria-hidden="true" />}
    </button>
  ))
  const notes = (
    <>
      {nearLimit && <span id={`${id}-count`} aria-live="polite" className={`text-[12px] tabular-nums ${tooLong ? 'font-bold text-poor-ink' : 'text-text-faint'}`}>{value.length} / {CUSTOM_MAX}{tooLong ? ' — too long' : ''}</span>}
      {(error || disabledReason) && <span role={error ? 'alert' : 'status'} className={error ? 'text-[13px] font-bold text-poor-ink' : working ? 'sr-only' : 'text-[12.5px] text-text-soft'}>{error || disabledReason}</span>}
    </>
  )

  if (variant === 'chat') {
    return (
      <form onSubmit={send} aria-label="Message odito" className="flex w-full max-w-[860px] flex-col gap-1.5">
        <div className="flex items-end gap-2.5 rounded-[18px] border-[1.5px] border-line-strong bg-card py-2.5 pl-4 pr-2.5 focus-within:border-indigo">
          <label htmlFor={id} className="sr-only">Message odito</label>
          <textarea
            ref={ref} id={id} rows={1} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown}
            placeholder="Reply to odito…"
            aria-invalid={tooLong || undefined}
            className="max-h-40 min-h-[36px] flex-1 resize-none border-0 bg-transparent py-1.5 text-[15px] leading-[1.5] text-foreground outline-none placeholder:text-text-faint"
          />
          {sendBtn('size-[38px]')}
        </div>
        <span className="flex flex-wrap items-center justify-between gap-2">{notes}</span>
      </form>
    )
  }

  return (
    <form onSubmit={send} aria-label="Message odito" className="flex w-full max-w-[780px] flex-col gap-2.5 rounded-[20px] border-[1.5px] border-line-strong bg-card pb-2.5 pl-[18px] pr-3.5 pt-3.5 shadow-lift focus-within:border-indigo">
      <label htmlFor={id} className="sr-only">Message odito</label>
      <textarea
        ref={ref} id={id} rows={2} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown}
        placeholder="e.g. Fix the missing alt text, or: Which pages get the most clicks?"
        aria-invalid={tooLong || undefined}
        className="w-full resize-none border-0 bg-transparent text-[16px] leading-[1.5] text-foreground outline-none placeholder:text-text-faint"
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-line px-2.5 text-[12px] font-bold text-text-strong">
          Up to
          <select value={maxProposals} onChange={(e) => onMaxProposals(Number(e.target.value))} className="bg-transparent font-bold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            {[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          changes
        </label>
        {uses.length > 0 && <span className="inline-flex h-8 items-center rounded-[9px] border border-line px-2.5 text-[12px] font-bold text-text-strong">Uses: {uses.join(' · ')}</span>}
        <span className="ml-auto">{sendBtn('size-10')}</span>
      </div>
      {(nearLimit || error || disabledReason) && <span className="flex flex-wrap items-center justify-between gap-2">{notes}</span>}
    </form>
  )
})

export default ChatComposer
