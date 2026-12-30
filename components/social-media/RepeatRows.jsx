"use client"

import { Plus, Trash2 } from 'lucide-react'
import { INPUT } from './FormField'

/** A small list of rows (offers, competitors), each a few labelled text inputs, with Add and Remove. */
export function RepeatRows({ label, rows, onChange, fields, addLabel, max, testId, showLabel = true }) {
  const set = (i, key, value) => onChange(rows.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)))
  return (
    <div data-testid={testId}>
      {showLabel && <p className="mb-1.5 text-sm font-semibold text-text-soft">{label}</p>}
      <div className="flex flex-col gap-3">
        {rows.map((row, i) => (
          <div key={i} className="rounded-tile border border-line p-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {fields.map((f) => (
                <input
                  key={f.key}
                  type="text"
                  aria-label={`${label} ${i + 1} ${f.label}`}
                  value={row[f.key]}
                  maxLength={f.max}
                  placeholder={f.label}
                  onChange={(e) => set(i, f.key, e.target.value)}
                  className={`${INPUT} ${f.wide ? 'sm:col-span-2' : ''}`}
                />
              ))}
            </div>
            <button type="button" onClick={() => onChange(rows.filter((_, idx) => idx !== i))} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-poor-ink hover:underline" aria-label={`Remove ${label} ${i + 1}`}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
            </button>
          </div>
        ))}
      </div>
      {rows.length < max && (
        <button type="button" onClick={() => onChange([...rows, Object.fromEntries(fields.map((f) => [f.key, '']))])} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-indigo hover:text-indigo-hover">
          <Plus className="h-4 w-4" aria-hidden="true" /> {addLabel}
        </button>
      )}
    </div>
  )
}

export default RepeatRows
