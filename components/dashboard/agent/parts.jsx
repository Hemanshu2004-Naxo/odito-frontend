"use client"

import Image from 'next/image'
import { AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

/** Reference palette tones -> token classes. */
export const TONE = Object.freeze({
  good: { pill: 'bg-good-surface text-good-ink', border: 'border-good-border', dot: 'bg-good', text: 'text-good-ink' },
  fair: { pill: 'bg-fair-surface text-fair-ink', border: 'border-fair-border', dot: 'bg-fair', text: 'text-fair-ink' },
  poor: { pill: 'bg-poor-surface text-poor-ink', border: 'border-poor-border', dot: 'bg-poor', text: 'text-poor-ink' },
  info: { pill: 'bg-blue-surface text-blue-ink', border: 'border-blue-border', dot: 'bg-blue', text: 'text-blue-ink' },
  muted: { pill: 'bg-track text-text-soft', border: 'border-line', dot: 'bg-text-faint', text: 'text-text-soft' },
  violet: { pill: 'bg-violet-surface text-accent-violet', border: 'border-line', dot: 'bg-accent-violet', text: 'text-accent-violet' },
})
const tone = (t) => TONE[t] || TONE.muted

/** White reference card (20px radius, 1px line). */
export function Card({ as: Tag = 'section', className = '', children, ...rest }) {
  return <Tag className={`overflow-hidden rounded-section border border-line bg-card ${className}`} {...rest}>{children}</Tag>
}

export function CardHead({ title, right, id }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3.5">
      <h2 id={id} className="m-0 text-[16px] font-extrabold">{title}</h2>
      {right}
    </div>
  )
}

export function Pill({ tone: t = 'muted', children, className = '' }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${tone(t).pill} ${className}`}>{children}</span>
}

/** Small grey tool/source chip ("WordPress", "Search Console"). */
export function SourceTag({ children }) {
  return <span className="rounded-[6px] bg-track px-1.5 py-px text-[10.5px] font-extrabold text-text-soft">{children}</span>
}

/**
 * The Odito mark on the agent tile. Light theme: the design's navy tile. Dark theme: `--ink` turns indigo there, which
 * clashes with the mark's blue/violet quarters, so the tile becomes a subtle dark surface with a hairline border.
 * Both themes use the brand kit's bright "on dark" mark (same file as the sidebar), since the tile is dark in both.
 */
export function OditoMarkTile({ size = 34, radius = 11, mark = 20, className = '' }) {
  return (
    <span aria-hidden="true" className={`flex flex-none items-center justify-center bg-ink dark:border dark:border-line dark:bg-surface-subtle ${className}`} style={{ width: size, height: size, borderRadius: radius }}>
      <Image src="/logo/odito-mark-on-dark.png" alt="" width={512} height={512} sizes={`${mark}px`} className="block object-contain" style={{ width: mark, height: mark }} />
    </span>
  )
}

export function AgentAvatar({ hidden = false }) {
  if (hidden) return <span className="w-[34px] flex-none" aria-hidden="true" />
  return <OditoMarkTile />
}

export function LoadingRows({ label = 'Loading', rows = 3 }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-2 p-4">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => <span key={i} className="h-4 animate-pulse rounded bg-track" style={{ width: `${90 - i * 15}%` }} />)}
    </div>
  )
}

export function EmptyNote({ title, children, action }) {
  return (
    <div className="flex flex-col items-start gap-2 px-4 py-5 text-[13px] text-text-soft">
      {title && <strong className="text-[14px] text-foreground">{title}</strong>}
      {children}
      {action}
    </div>
  )
}

export function ErrorNote({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 px-4 py-4 text-[13px] text-poor-ink">
      <AlertCircle className="size-4 flex-none" aria-hidden="true" />
      <span className="flex-1">{message}</span>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

/** A coloured notice box (bridge missing, limit reached, run states). */
export function Notice({ tone: t = 'info', title, children, action, busy = false, role = 'note' }) {
  return (
    <div role={role} className={`flex flex-col gap-1.5 rounded-[14px] border-2 p-3.5 ${tone(t).border} bg-card`}>
      <span className={`flex items-center gap-2 text-[13.5px] font-extrabold ${tone(t).text}`}>
        {busy && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
        {title}
      </span>
      {children && <span className="text-[13px] leading-[1.55] text-foreground">{children}</span>}
      {action && <span className="flex flex-wrap gap-2 pt-1">{action}</span>}
    </div>
  )
}

/**
 * Confirmation dialog (Radix AlertDialog: focus is trapped and returns to the trigger; Escape cancels).
 * `children` shows exactly what will happen (e.g. the new value). It is opened from state (not a Radix trigger), so
 * `returnFocusRef` names the button focus goes back to on close.
 */
export function ConfirmDialog({ open, onOpenChange, title, description, children, confirmLabel, confirmTone = 'default', onConfirm, busy = false, returnFocusRef = null, confirmDisabled = false }) {
  return (
    <AlertDialog open={open} onOpenChange={(v) => { if (!busy) onOpenChange(v) }}>
      <AlertDialogContent
        className="max-w-[560px]"
        onCloseAutoFocus={(e) => { if (returnFocusRef?.current) { e.preventDefault(); returnFocusRef.current.focus() } }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy || confirmDisabled}
            onClick={(e) => { e.preventDefault(); onConfirm() }}
            className={confirmTone === 'danger' ? 'bg-poor text-white hover:brightness-95' : confirmTone === 'good' ? 'bg-good text-white hover:brightness-95' : ''}
          >
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * Design frame "States": an empty / setup / loading / cancelled / failed / limit / blocked / update card. Icon tile in
 * the tone colour, title, text, an optional "safe" line (what did NOT happen to the site) and up to two actions.
 */
export function StateCard({ tone: t = 'info', icon: Icon = AlertCircle, title, children, safe, actions, busy = false, skeleton = false, role = 'status', compact = false, testId }) {
  return (
    <div role={role} data-testid={testId} className={`flex gap-3.5 rounded-[16px] border bg-card ${compact ? 'p-3.5' : 'p-[18px]'} ${tone(t).border}`}>
      <span aria-hidden="true" className={`flex size-10 flex-none items-center justify-center rounded-[12px] ${tone(t).pill}`}>
        {busy ? <Loader2 className="size-[18px] animate-spin motion-reduce:animate-none" /> : <Icon className="size-[18px]" strokeWidth={2.2} />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {skeleton && (
          <span aria-hidden="true" className="flex flex-col gap-1.5 pb-1">
            {[70, 52, 38].map((w) => <span key={w} className="h-2.5 animate-pulse rounded bg-track motion-reduce:animate-none" style={{ width: `${w}%` }} />)}
          </span>
        )}
        <strong className="text-[15px] leading-[1.35] text-foreground">{title}</strong>
        {children && <span className="text-[13.5px] leading-[1.55] text-text-strong">{children}</span>}
        {safe && <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-good-ink"><span aria-hidden="true">✓</span>{safe}</span>}
        {actions && <span className="flex flex-wrap gap-2 pt-1.5">{actions}</span>}
      </div>
    </div>
  )
}

/** Each word in its own element, keyed by its place in the text: only words that are new fade in. */
const fadeWords = (text, key) => text.split(/(\s+)/).map((w, i) => (w && !/^\s/.test(w) ? <span key={`${key}-${i}`} className="agent-word">{w}</span> : w))

/** Inline **bold** and `code` as React nodes (never HTML). */
function inline(text, keyBase, fade = false) {
  const words = (t, at) => (fade ? fadeWords(t, `${keyBase}-w${at}`) : [t])
  const out = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0; let m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(...words(text.slice(last, m.index), last))
    const tok = m[0]
    out.push(tok.startsWith('**')
      ? <strong key={`${keyBase}-${m.index}`}>{words(tok.slice(2, -2), m.index)}</strong>
      : <code key={`${keyBase}-${m.index}`} className="rounded bg-track px-1 font-mono text-[0.9em]">{tok.slice(1, -1)}</code>)
    last = m.index + tok.length
  }
  if (last < text.length) out.push(...words(text.slice(last), last))
  return out
}

/**
 * The agent's answer text. The model writes light Markdown; this renders headings, rules, bullet / numbered lists,
 * paragraphs, **bold** and `code` as React elements only (no innerHTML, no links), so site text can't inject markup.
 * `fade`: the answer is being written; each new word fades in.
 */
export function AgentMarkdown({ text, fade = false }) {
  const blocks = []
  let list = null
  const flush = () => { if (list) { blocks.push(list); list = null } }
  String(text || '').split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trimEnd()
    const t = line.trim()
    if (!t) { flush(); return }
    // Markdown table rows ("| a | b |"); the "|---|---|" separator row is dropped.
    if (/^\|.*\|$/.test(t)) {
      if (/^\|[\s:|-]+\|$/.test(t)) return
      const cells = t.slice(1, -1).split('|').map((c) => c.trim())
      const prev = blocks[blocks.length - 1]
      if (!list && prev?.type === 'table') prev.rows.push(cells)
      else { flush(); blocks.push({ type: 'table', key: n, head: cells, rows: [] }) }
      return
    }
    if (/^-{2,}$|^\*{3,}$|^_{3,}$/.test(t)) { flush(); blocks.push({ type: 'hr', key: n }); return }
    const h = t.match(/^(#{1,4})\s+(.*)$/)
    if (h) { flush(); blocks.push({ type: 'h', key: n, text: h[2] }); return }
    const b = line.match(/^(\s*)[-*•]\s+(.*)$/)
    const o = t.match(/^(\d+)[.)]\s+(.*)$/)
    if (b || o) {
      const type = b ? 'ul' : 'ol'
      if (!list || list.type !== type) { flush(); list = { type, key: n, items: [] } }
      list.items.push({ text: b ? b[2] : o[2], nested: b ? b[1].length >= 2 : false })
      return
    }
    if (list && /^\s{2,}/.test(line)) { list.items[list.items.length - 1].text += ` ${t}`; return }
    flush()
    const prev = blocks[blocks.length - 1]
    if (prev?.type === 'p' && prev.open) prev.text += `\n${t}`
    else blocks.push({ type: 'p', key: n, text: t, open: true })
  })
  flush()
  return (
    <div className="flex flex-col gap-2.5" data-testid="agent-answer">
      {blocks.map((bl) => {
        if (bl.type === 'hr') return <hr key={bl.key} className="my-1 border-line-subtle" />
        if (bl.type === 'table') {
          return (
            <div key={bl.key} className="overflow-x-auto rounded-[12px] border border-line">
              <table className="w-full border-collapse text-[14px]">
                <thead className="bg-surface-subtle">
                  <tr>{bl.head.map((c, i) => <th key={i} scope="col" className="px-3 py-2 text-left font-extrabold">{inline(c, `${bl.key}-h${i}`, fade)}</th>)}</tr>
                </thead>
                <tbody>
                  {bl.rows.map((r, ri) => (
                    <tr key={ri} className="border-t border-line-subtle">
                      {bl.head.map((_, ci) => <td key={ci} className="px-3 py-2 align-top">{inline(r[ci] || '', `${bl.key}-${ri}-${ci}`, fade)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        if (bl.type === 'h') return <h3 key={bl.key} className="m-0 pt-1 text-[16px] font-extrabold">{inline(bl.text.replace(/^\*\*|\*\*$/g, ''), bl.key, fade)}</h3>
        if (bl.type === 'ul' || bl.type === 'ol') {
          const Tag = bl.type
          return (
            <Tag key={bl.key} className={`m-0 flex flex-col gap-1 pl-5 ${bl.type === 'ul' ? 'list-disc' : 'list-decimal'}`}>
              {bl.items.map((it, i) => <li key={i} className={it.nested ? 'ml-4' : ''}>{inline(it.text, `${bl.key}-${i}`, fade)}</li>)}
            </Tag>
          )
        }
        return <p key={bl.key} className="m-0 whitespace-pre-wrap">{inline(bl.text, bl.key, fade)}</p>
      })}
    </div>
  )
}

/** Small table header cell row used by the Approvals / Change log / Settings tables (11px uppercase). */
export function TableHead({ cols, className = '' }) {
  return (
    <div role="row" className={`hidden gap-3 bg-surface-subtle px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-soft md:grid ${className}`}>
      {cols.map((c, i) => <span key={i} role="columnheader">{c}</span>)}
    </div>
  )
}

/** A value box for diffs: monospace-free, wraps, "(empty)" in red when there is no value. */
export function ValueBox({ label, value, tone: t }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint">{label}</span>
      {value
        ? <span className={`whitespace-pre-wrap break-words rounded-[10px] border border-line px-3 py-2 text-[13px] leading-[1.5] ${t === 'new' ? 'bg-good-surface font-semibold text-good-ink' : 'bg-surface-subtle text-foreground'}`}>{value}</span>
        : <span className="rounded-[10px] border border-line bg-surface-subtle px-3 py-2 text-[13px] font-bold text-poor-ink">(empty)</span>}
    </div>
  )
}

/**
 * The JSON-LD a change publishes, one labelled code block per page (changeSchemaBlocks). Read-only: the code is exactly
 * what Odito outputs, so people approve the schema itself, not a summary of it. `compact` caps the height for dialogs.
 */
export function SchemaBlocks({ blocks, compact = false }) {
  if (!blocks?.length) return null
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-testid="schema-blocks">
      <span className="text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint">Schema Odito will add (JSON-LD)</span>
      <div className={`flex flex-col gap-2 ${compact ? 'max-h-[34vh] overflow-y-auto' : ''}`}>
        {blocks.map((b) => (
          <figure key={b.label} className="m-0 flex min-w-0 flex-col gap-1">
            <figcaption className="text-[12px] font-bold text-text-strong">{b.label}</figcaption>
            <pre tabIndex={0} aria-label={`JSON-LD for ${b.label}`} className="m-0 max-w-full overflow-x-auto rounded-[10px] border border-line bg-surface-subtle px-3 py-2 font-mono text-[12px] leading-[1.5] text-foreground">{b.code}</pre>
          </figure>
        ))}
      </div>
    </div>
  )
}
