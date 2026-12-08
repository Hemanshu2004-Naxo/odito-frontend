"use client"

/**
 * Shared form primitives for the Social Media AI settings and catalog forms, so every field looks and behaves the
 * same: a label, the control, an optional hint, and an inline error tied to the control for screen readers.
 */
export const INPUT = 'w-full rounded-control border border-line bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-text-faint  transition-colors focus:border-indigo focus:outline-none focus:ring-2 focus:ring-indigo/20 hover:border-line disabled:cursor-not-allowed disabled:opacity-60'

export function Field({ label, htmlFor, hint, error = null, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-text-soft">{label}</label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} role="alert" className="mt-1 text-xs font-medium text-poor-ink">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-text-faint">{hint}</p>
      ) : null}
    </div>
  )
}

export const PRIMARY_BUTTON = 'inline-flex items-center justify-center gap-2 rounded-control bg-ink px-4 py-2.5 text-sm font-semibold text-white  transition-colors hover:bg-ink-hover  disabled:cursor-not-allowed disabled:opacity-60'
export const SECONDARY_BUTTON = 'inline-flex items-center justify-center gap-2 rounded-control border border-line bg-card px-3.5 py-2 text-sm font-semibold text-text-soft  transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60'
export const DANGER_LINK = 'inline-flex items-center gap-1 text-xs font-medium text-poor-ink hover:text-poor-ink disabled:cursor-not-allowed disabled:opacity-60'

export function ErrorNote({ children, className = '' }) {
  if (!children) return null
  return <p role="alert" className={`rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink ${className}`}>{children}</p>
}
