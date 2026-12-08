import { AlertTriangle, Check, Loader2, Sparkles, XCircle } from 'lucide-react'

const TONES = {
  success: { box: 'border-good-border bg-good-surface', icon: 'bg-good text-white', sub: 'text-good-ink', Icon: Check },
  warning: { box: 'border-fair-border bg-fair-surface', icon: 'bg-fair text-white', sub: 'text-fair-ink', Icon: AlertTriangle },
  error: { box: 'border-poor-border bg-poor-surface', icon: 'bg-poor text-white', sub: 'text-poor-ink', Icon: XCircle },
  working: { box: 'border-info-border bg-indigo-surface', icon: 'bg-indigo text-white', sub: 'text-indigo', Icon: Loader2, spin: true },
  neutral: { box: 'border-line bg-surface-subtle', icon: 'bg-line-strong text-white', sub: 'text-text-faint', Icon: Sparkles },
}

/**
 * Status chip in the AI Strategy page header. `view` is derived from the SERVER's state
 * (lib/socialMedia/aiStrategy.js statusView) — it never claims "complete" on its own.
 */
export function StrategyStatusCard({ view }) {
  const tone = TONES[view.tone] || TONES.neutral
  const { Icon } = tone
  return (
    <div className={`flex shrink-0 items-center gap-2.5 rounded-control border px-3 py-1.5 ${tone.box}`} data-testid="strategy-status" data-tone={view.tone} role="status">
      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${tone.icon}`}>
        <Icon className={`size-3.5 ${tone.spin ? 'animate-spin' : ''}`} strokeWidth={2.5} />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-bold leading-tight text-foreground" data-testid="strategy-status-title">{view.title}</span>
        <span className={`block text-[11px] leading-tight ${tone.sub}`}>{view.subtitle}</span>
      </span>
    </div>
  )
}

export default StrategyStatusCard
