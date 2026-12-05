/** Small presentational pieces of the Weekly Tasks screens (kept local so this feature stays self-contained). */
export const TONE = Object.freeze({
  good: 'bg-good-surface text-good-ink',
  fair: 'bg-fair-surface text-fair-ink',
  poor: 'bg-poor-surface text-poor-ink',
  info: 'bg-blue-surface text-blue-ink',
  violet: 'bg-violet-surface text-accent-violet',
  muted: 'bg-track text-text-soft',
})

export function Pill({ tone = 'muted', children, className = '', ...rest }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${TONE[tone] || TONE.muted} ${className}`} {...rest}>{children}</span>
}

export function Panel({ as: Tag = 'section', className = '', children, ...rest }) {
  return <Tag className={`rounded-section border border-line bg-card ${className}`} {...rest}>{children}</Tag>
}

export function Note({ tone = 'muted', children }) {
  return <p className={`m-0 rounded-[10px] px-3 py-2 text-[12.5px] leading-[1.5] ${TONE[tone] || TONE.muted}`}>{children}</p>
}
