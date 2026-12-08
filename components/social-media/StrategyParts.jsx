"use client"

import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { IconBubble } from '@/components/dashboard/home/parts'

/**
 * Compact building blocks for the AI Strategy view. The strategy is a concise strategic document, so every block is
 * small by default: short lists, tags, and an expandable "details" area for the secondary information.
 */

export function StrategyCard({ icon: Icon, title, subtitle, children, testId, className = '', action = null, iconColor = 'var(--accent-violet)' }) {
  return (
    <section className={`flex min-w-0 flex-col gap-3.5 rounded-card border border-line bg-card p-[18px] sm:p-[22px] ${className}`} data-testid={testId}>
      <div className="flex flex-wrap items-center gap-3">
        {Icon && <IconBubble icon={Icon} color={iconColor} />}
        <div className="flex min-w-[160px] flex-1 flex-col">
          <h3 className="m-0 text-[16px] font-extrabold leading-tight text-foreground">{title}</h3>
          {subtitle && <p className="text-[12px] text-text-faint">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div>{children}</div>
    </section>
  )
}

export const Bullets = ({ items }) => (items?.length ? (
  <ul className="flex flex-col gap-1">
    {items.map((item) => (
      <li key={item} className="flex items-start gap-2 text-sm text-text-soft"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-line-strong" aria-hidden="true" />{item}</li>
    ))}
  </ul>
) : null)

export const Chips = ({ items, testId, tone = 'slate' }) => (items?.length ? (
  <div className="flex flex-wrap gap-1.5" data-testid={testId}>
    {items.map((item) => (
      <span key={item} className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone === 'violet' ? 'border-info-border bg-indigo-surface text-indigo' : 'border-line bg-surface-subtle text-text-soft'}`}>{item}</span>
    ))}
  </div>
) : null)

export function Labelled({ label, children }) {
  if (!children) return null
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-text-soft">{label}</p>
      <div className="mt-0.5 text-sm text-foreground">{children}</div>
    </div>
  )
}

/**
 * Secondary detail behind a toggle (collapsed by default). The button reports its state (`aria-expanded`) and is
 * tied to the region it controls; the content is not rendered while collapsed, so it adds nothing to the page.
 */
export function Expandable({ children, label = 'Show details', openLabel = 'Hide details', testId }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  if (!children) return null
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={id}
        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo hover:text-indigo-hover"
      >
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        {open ? openLabel : label}
      </button>
      {open && <div id={id} className="mt-3 flex flex-col gap-3 border-t border-line-row pt-3" data-testid={testId}>{children}</div>}
    </div>
  )
}

/** A heading that groups related cards ("Content strategy", "Execution strategy", ...). */
export function Group({ title, description, children, testId }) {
  return (
    <section className="space-y-3" data-testid={testId} aria-label={title}>
      <div>
        <h2 className="text-[13px] font-extrabold uppercase tracking-[0.07em] text-text-faint">{title}</h2>
        {description && <p className="text-sm text-text-soft">{description}</p>}
      </div>
      {children}
    </section>
  )
}

export function Pill({ children, tone = 'slate', className = '' }) {
  const tones = {
    slate: 'border-line bg-surface-subtle text-text-soft',
    green: 'border-good-border bg-good-surface text-good-ink',
    amber: 'border-fair-border bg-fair-surface text-fair-ink',
    violet: 'border-info-border bg-indigo-surface text-indigo',
    blue: 'border-blue-border bg-blue-surface text-blue-ink',
    red: 'border-poor-border bg-poor-surface text-poor-ink',
  }
  return <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tones[tone] || tones.slate} ${className}`}>{children}</span>
}
