"use client"

import { hostOf, safeHref } from "@/components/dashboard/google-aio-visibility/format"

const HOW = { found: "Read on your website", inferred: "Worked out from your website" }

/**
 * Where automatic values came from, under the field they fill: page, quoted text, and whether it was read or worked out. `facts` from
 * profile.autoFill.sources[field]; nothing for a value the customer entered. `current` hides the source of a value that was changed.
 */
export default function FieldSource({ facts, current }) {
  const norm = (v) => String(v ?? "").trim().toLowerCase()
  const now = (Array.isArray(current) ? current : [current]).map(norm)
  const shown = (facts || []).filter((f) => now.includes(norm(f.value)))
  if (!shown.length) return null
  const all = [...new Set(shown.map((f) => HOW[f.origin] || HOW.found))]
  return (
    <details className="mt-1 text-xs text-text-faint" data-testid="field-source">
      <summary className="cursor-pointer py-1">{all.length === 1 ? all[0] : "From your website"}</summary>
      <ul className="m-0 mt-1 list-none space-y-2 border-l border-line p-0 pl-3">
        {shown.map((f) => {
          const href = safeHref(f.sourceUrl)
          return (
            <li key={`${f.value}-${f.sourceUrl}`}>
              {shown.length > 1 ? <span className="font-medium text-foreground">{String(f.value)}: </span> : null}
              “{f.evidence}”{" "}
              {href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline underline-offset-2">{hostOf(href)}{new URL(href).pathname}</a> : null}
            </li>
          )
        })}
      </ul>
    </details>
  )
}
