import { ChevronRight } from 'lucide-react'

/** One actionable insight row inside the AI recommendations card. */
export function RecommendationCard({ recommendation, onSelect }) {
  const Icon = recommendation.icon

  return (
    <button
      type="button"
      onClick={() => onSelect?.(recommendation)}
      className="group flex w-full items-start gap-3 rounded-tile border border-line bg-card p-3.5 text-left transition-colors hover:border-info-border hover:bg-info-surface"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-indigo-surface text-indigo">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{recommendation.title}</span>
        <span className="mt-0.5 block text-sm leading-relaxed text-text-faint">{recommendation.description}</span>
      </span>
      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-indigo" />
    </button>
  )
}

export default RecommendationCard
