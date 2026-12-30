"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useEditApprovedQuestions } from "@/hooks/useAiVisibilityQuestions"
import { describeQuestionError, issueText } from "../shared/format"
import { ErrorNote } from "../shared/parts"

const MIN = 3
const MAX = 6

/**
 * Edit the automatic questions. Saving creates a new version: earlier results stay with the questions they were asked with. The server
 * checks every question (no business name, no web address, 500 characters) and reports a problem per question.
 */
export default function EditQuestionsDialog({ open, onOpenChange, projectId, set }) {
  const save = useEditApprovedQuestions(projectId)
  const nextKey = useRef(0)
  const [rows, setRows] = useState([])
  const start = () => (set?.questions || []).filter((q) => q.enabled !== false).map((q) => ({ key: q.id, id: q.id, text: q.text }))
  useEffect(() => { if (open) { setRows(start()); save.reset?.() } }, [open, set?.version]) // eslint-disable-line react-hooks/exhaustive-deps
  const issues = save.error?.details?.issues || []
  const problem = (i) => issues.filter((x) => x.index === i).map((x) => issueText(x.code)).join(" ")
  const general = save.error && !issues.some((x) => x.index != null)
  const change = (key, text) => setRows((r) => r.map((x) => (x.key === key ? { ...x, text } : x)))
  const dirty = JSON.stringify(rows.map((r) => r.text)) !== JSON.stringify(start().map((r) => r.text))
  const complete = rows.length >= MIN && rows.every((r) => r.text.trim())
  const onSave = () => save.mutate({ version: set.version, questions: rows.map(({ id, text }) => ({ ...(id ? { id } : {}), text: text.trim() })) }, { onSuccess: () => onOpenChange(false) })
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!save.isPending) onOpenChange(v) }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit questions</DialogTitle>
          <DialogDescription>Ask what a customer would ask, without your business name. Saving creates a new version, and the next run uses it. Results so far are kept.</DialogDescription>
        </DialogHeader>
        <ol className="m-0 list-none space-y-4 p-0">
          {rows.map((r, i) => (
            <li key={r.key}>
              <label htmlFor={`eq-${r.key}`} className="text-sm font-medium">Question {i + 1}</label>
              <div className="mt-1 flex items-start gap-2">
                <textarea id={`eq-${r.key}`} rows={2} maxLength={500} value={r.text} onChange={(e) => change(r.key, e.target.value)} disabled={save.isPending} aria-invalid={problem(i) ? true : undefined} aria-describedby={problem(i) ? `eq-${r.key}-err` : undefined}
                  className="block w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
                <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`Remove question ${i + 1}`} disabled={rows.length <= MIN || save.isPending} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}><X className="size-4" aria-hidden /></Button>
              </div>
              {problem(i) ? <p id={`eq-${r.key}-err`} role="alert" className="mt-1 text-xs text-poor-ink">{problem(i)}</p> : null}
            </li>
          ))}
        </ol>
        {rows.length < MAX ? <Button type="button" variant="outline" className="justify-self-start" disabled={save.isPending} onClick={() => { nextKey.current += 1; setRows((r) => [...r, { key: `new-${nextKey.current}`, text: "" }]) }}>Add question</Button> : null}
        <p className="m-0 text-xs text-text-faint">{MIN} to {MAX} questions.</p>
        {general ? <ErrorNote>{describeQuestionError(save.error)}</ErrorNote> : null}
        <DialogFooter>
          <Button variant="outline" disabled={save.isPending} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSave} disabled={!dirty || !complete || save.isPending}>{save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}{save.isPending ? "Saving…" : "Save new version"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
