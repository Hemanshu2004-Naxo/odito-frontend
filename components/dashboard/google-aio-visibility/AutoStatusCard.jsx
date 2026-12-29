"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSaveBusinessProfile } from "@/hooks/useAiVisibilityQuestions"
import { Panel, ErrorNote, Notice } from "../shared/parts"
import { describeQuestionError } from "../shared/format"
import { COUNTRY_OPTIONS } from "../shared/profile/BusinessProfilePanel"
import ListField from "../shared/questions/ListField"
import { formatDateTime, limitText } from "./format"

const STEP_TEXT = {
  profile: "Reading your website to fill in your business profile.",
  questions: "Writing the questions your customers might ask.",
  run: "Asking Google and Claude your questions.",
}
const WHY_ASK = {
  not_on_site: "We could not find this on your website.",
  site_blocked: "Your website did not let us read it, so we need this from you.",
  site_unreachable: "We could not open your website, so we need this from you.",
  site_empty: "Your website has too little text for us to read.",
  site_spam: "Your website looks hacked, so we did not use what it says.",
  too_few_questions: "What we know about your business is not enough to write three good questions.",
}

/** The one short question of the automatic run. Only the asked fields are sent; saving continues the run by itself. */
function AskCard({ projectId, question }) {
  const fields = question.fields || []
  const save = useSaveBusinessProfile(projectId)
  const [country, setCountry] = useState("")
  const [services, setServices] = useState([])
  const changes = { ...(fields.includes("country") && country ? { country } : {}), ...(fields.includes("services") && services.length ? { services } : {}) }
  const complete = Object.keys(changes).length === fields.length
  const title = fields.length > 1 ? "Where are your customers, and what do you offer?" : fields[0] === "country" ? "Which country are your customers in?" : "What do you offer?"
  return (
    <Panel title={title} description={`${WHY_ASK[question.reason] || (question.reason?.startsWith("site_") ? WHY_ASK.site_blocked : WHY_ASK.not_on_site)} The check continues by itself after you answer.`}>
      <form className="max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); if (complete) save.mutate(changes) }} data-testid="aiv-ask">
        {fields.includes("country") ? (
          <div>
            <label htmlFor="ask-country" className="text-sm font-medium">Target country</label>
            <select id="ask-country" value={country} onChange={(e) => setCountry(e.target.value)} className="mt-2 block min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
              <option value="">Choose a country</option>
              {COUNTRY_OPTIONS.map((o) => <option key={o.code} value={o.code}>{o.name}</option>)}
            </select>
          </div>
        ) : null}
        {fields.includes("services") ? (
          <ListField id="ask-services" label="Services or products" hint="Press Enter after each one." placeholder="e.g. Teeth whitening…" value={services} onChange={setServices} disabled={save.isPending} />
        ) : null}
        {save.error ? <ErrorNote>{describeQuestionError(save.error)}</ErrorNote> : null}
        <Button type="submit" disabled={!complete || save.isPending}>
          {save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {save.isPending ? "Saving…" : "Save and continue"}
        </Button>
      </form>
    </Panel>
  )
}

/**
 * What the automatic check is doing, in plain words: `auto` from the summary API. Renders nothing for a project without one, and nothing
 * for its running step once a run is in flight (the run has its own progress card).
 */
export default function AutoStatusCard({ projectId, auto, running }) {
  if (!auto) return null
  const spam = auto.suspiciousPages || []
  const working = auto.status === "waiting" || auto.status === "working"
  return (
    <>
      {spam.length ? (
        <Notice tone="warn">
          <span className="font-bold">Your website may have been hacked.</span> {spam.length} {spam.length === 1 ? "page shows" : "pages show"} spam that does not belong to your business. We did not use {spam.length === 1 ? "it" : "them"}. Please tell whoever manages your website:{" "}
          <span className="break-all">{spam.slice(0, 3).map((p) => (typeof p === "string" ? p : p.url)).join(", ")}{spam.length > 3 ? ` and ${spam.length - 3} more` : ""}</span>
        </Notice>
      ) : null}
      {auto.status === "needs_input" && auto.question ? <AskCard projectId={projectId} question={auto.question} /> : null}
      {working && !running ? (
        <section aria-label="Automatic check" className="rounded-[14px] border border-line bg-card p-4">
          <p role="status" aria-live="polite" className="m-0 flex items-center gap-2 text-sm"><Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden /><span>{STEP_TEXT[auto.step] || STEP_TEXT.profile} You can leave this page.</span></p>
        </section>
      ) : null}
      {auto.status === "delayed" ? <Notice tone="warn">{limitText(auto.reason) || "Something did not answer in time."} The automatic check will try again{auto.availableAt ? ` ${formatDateTime(auto.availableAt)}` : " later"}. You do not have to do anything.</Notice> : null}
      {auto.status === "failed" ? <ErrorNote>The automatic check could not finish. You can fill in your business profile and questions yourself.</ErrorNote> : null}
    </>
  )
}
