export const CONTENT_FIELD_CLASS =
  'w-full rounded-control border border-line bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-text-faint  transition-colors focus:border-indigo focus:outline-none focus:ring-2 focus:ring-indigo/20 hover:border-line'

/** Labeled field shell shared by every Edit Content input/textarea. */
export function ContentField({ label, helper, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-text-soft">{label}</label>
      {children}
      {helper && <p className="mt-1.5 text-xs text-text-faint">{helper}</p>}
    </div>
  )
}

export default ContentField
