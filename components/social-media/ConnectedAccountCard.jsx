import { Facebook, Instagram } from 'lucide-react'
import { ACCOUNT_STATE, accountStatusLabel } from '@/lib/socialMedia/accountViewModel'

const PLATFORM_META = {
  facebook: { label: 'Facebook', Icon: Facebook, badgeClass: 'bg-[#1877F2]' },
  instagram: { label: 'Instagram', Icon: Instagram, badgeClass: 'bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF]' },
}

// Dashboard status colours: good = connected, fair = needs action, poor = error, faint = not connected.
const TONE = {
  healthy: { text: 'text-good-ink', dot: 'bg-good' },
  warning: { text: 'text-fair-ink', dot: 'bg-fair' },
  error: { text: 'text-poor-ink', dot: 'bg-poor' },
  neutral: { text: 'text-text-faint', dot: 'bg-line-strong' },
}

function toneFor(vm) {
  if (vm.state === ACCOUNT_STATE.CONNECTED) return vm.needsPermission ? TONE.warning : TONE.healthy
  if (vm.state === ACCOUNT_STATE.EXPIRED) return TONE.warning
  if (vm.state === ACCOUNT_STATE.ERROR) return TONE.error
  return TONE.neutral
}

/**
 * Connection status for one platform, as a 42px chip in the page header (the height of the header buttons).
 * The colour and label follow the REAL backend state.
 */
export function ConnectedAccountCard({ account }) {
  const meta = PLATFORM_META[account.platform]
  if (!meta) return null
  const { label, Icon, badgeClass } = meta
  const tone = toneFor(account)

  return (
    <div className="flex h-[42px] items-center gap-2 rounded-control border border-line bg-card pr-3.5 pl-2" data-testid={`overview-${account.platform}-pill`} data-state={account.state}>
      <span className={`flex size-[26px] shrink-0 items-center justify-center rounded-full text-white ${badgeClass}`} aria-hidden="true">
        <Icon className="size-3.5" />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-[13px] font-bold text-foreground">{label}</span>
        <span className={`flex items-center gap-1 text-[11px] font-bold ${tone.text}`}>
          <span className={`size-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
          {accountStatusLabel(account)}
        </span>
      </span>
    </div>
  )
}

export default ConnectedAccountCard
