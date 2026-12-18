"use client"

import { memo, useEffect, useId, useRef, useState } from "react"
import { Loader2, Plus, Upload, X } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useAuthorProfile, useSaveAuthorProfile, useSetAuthorBox, useUploadAuthorPhoto } from "@/hooks/useAuthorSchemaFix"
import { describeAuthorFixError } from "./authorSchemaFix"
import { BODY, BTN, CARD, ERROR_TEXT, ErrorNotice, INPUT, INSET, LABEL, META, PRIMARY, useAfterDelay } from "./authorFixUi"

// "Complete your author profile": the facts Odito never invents. Saved as the author's WordPress profile through the
// Odito SEO Bridge, then the fix preview runs again with them. Validation is blur-first: nothing is marked wrong while
// typing in a field never left, an error clears as soon as the field is focused, and Save is never disabled.
// Unsaved changes are kept in this browser (per project and author) until they are saved or discarded.

const FIELD_LABEL = "mb-1 block text-[14px] font-semibold text-foreground"
const SPIN = "animate-spin motion-reduce:animate-none"
const PLACEHOLDERS = new Set(["admin", "administrator", "editor", "author", "user", "webmaster", "root", "test", "guest", "staff", "team"])
const words = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length

/** Field rules (the server checks again and is the authority). Returns the message to show, or null. */
export function fieldError(field, value) {
  switch (field) {
    case "display_name": {
      const v = String(value || "").trim()
      if (v.length < 2) return "Enter the author's real name, as readers should see it."
      if (PLACEHOLDERS.has(v.toLowerCase()) || v.includes("@")) return `Enter a person's name. "${v}" is a username or placeholder.`
      return v.length > 100 ? "Keep the name under 100 characters." : null
    }
    case "bio": {
      const v = String(value || "").trim()
      if (!v) return null
      if (words(v) < 6) return "Write at least 6 words: who the author is and what they know."
      return v.length > 1000 ? "Keep the bio under 1000 characters." : null
    }
    case "job_title":
      return String(value || "").trim().length > 100 ? "Keep the job title under 100 characters." : null
    case "same_as": {
      for (const u of value || []) {
        const t = String(u || "").trim()
        if (!t) continue
        let ok = false
        try { const url = new URL(t); ok = ["https:", "http:"].includes(url.protocol) && url.hostname.includes(".") } catch { ok = false }
        if (!ok) return `Enter a full web address like https://www.linkedin.com/in/name ("${t.slice(0, 40)}" is not one).`
      }
      return (value || []).filter((u) => String(u || "").trim()).length > 10 ? "Add at most 10 profile links." : null
    }
    default:
      return null
  }
}

const FIELDS = ["display_name", "job_title", "bio", "same_as"]
const DRAFT_FIELDS = ["display_name", "job_title", "bio", "knows_about", "same_as", "works_for_site"]
const draftKeyOf = (projectId, userId) => `odito:author-profile-draft:${projectId}:${userId}`
export function readDraft(key) {
  try {
    const d = JSON.parse(window.localStorage.getItem(key) || "null")
    return d && typeof d.values === "object" && d.values ? d : null
  } catch { return null }
}
function writeDraft(key, draft) { try { window.localStorage.setItem(key, JSON.stringify(draft)) } catch { /* storage full or blocked: the form still works */ } }
function removeDraft(key) { try { window.localStorage.removeItem(key) } catch { /* ignore */ } }
const formOf = (v) => ({ ...v, same_as: v.same_as?.length ? v.same_as : [""] })
/** The draft's values that fit the form (an old or damaged draft cannot inject other fields). */
function draftValues(base, draft) {
  const out = { ...base }
  for (const f of DRAFT_FIELDS) {
    const v = draft?.values?.[f]
    if (f === "works_for_site" ? typeof v === "boolean" : f === "knows_about" || f === "same_as" ? Array.isArray(v) && v.every((x) => typeof x === "string") : typeof v === "string") out[f] = v
  }
  return out
}

/** Icon-only button: square 44px target, an accessible name, and a real tooltip on hover and keyboard focus. */
function IconButton({ label, onClick, children }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={label} onClick={onClick}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a78bfa]">
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent className="text-[12px] motion-reduce:animate-none">{label}</TooltipContent>
    </Tooltip>
  )
}

function AuthorForm({ projectId, taskId, author, topicSuggestions, siteName, onSaved }) {
  const ids = useId()
  const save = useSaveAuthorProfile(projectId, taskId)
  const upload = useUploadAuthorPhoto(projectId, taskId)
  const box = useSetAuthorBox(projectId, taskId)
  const initial = author.values
  const draftKey = draftKeyOf(projectId, author.userId)
  const [restored, setRestored] = useState(() => readDraft(draftKey)) // unsaved changes brought back from this browser
  const [values, setValues] = useState(() => formOf(restored ? draftValues(initial, restored) : initial))
  const [shown, setShown] = useState({}) // field -> message currently shown
  const [edited, setEdited] = useState({}) // fields changed since the last Save (a server error on them is out of date)
  const [topicDraft, setTopicDraft] = useState("")
  const [savedNote, setSavedNote] = useState(null)
  const refs = useRef({})
  const fileRef = useRef(null)
  const firstHash = useRef(true)
  const slowSave = useAfterDelay(save.isPending)
  const slowUpload = useAfterDelay(upload.isPending)

  // A new profile from the server (after a save, an upload or a reload) resets the form to what WordPress holds,
  // keeping any unsaved changes still stored for this author.
  useEffect(() => {
    if (firstHash.current) { firstHash.current = false; return }
    const d = readDraft(draftKey)
    setValues(formOf(d ? draftValues(author.values, d) : author.values))
    setRestored(d); setShown({}); setEdited({})
  }, [author.profileHash]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep unsaved changes in this browser, so a refresh or a closed tab loses nothing; nothing is stored once the
  // form matches the saved profile again.
  useEffect(() => {
    const t = setTimeout(() => {
      if (Object.keys(changedFields()).length) writeDraft(draftKey, { profileHash: author.profileHash, values: Object.fromEntries(DRAFT_FIELDS.map((f) => [f, values[f]])), savedAt: Date.now() })
      else removeDraft(draftKey)
    }, 300)
    return () => clearTimeout(t)
  }, [values]) // eslint-disable-line react-hooks/exhaustive-deps

  const discardDraft = () => {
    removeDraft(draftKey)
    setValues(formOf(initial)); setRestored(null); setShown({}); setEdited({}); setSavedNote(null)
  }

  const serverErrors = save.error?.fields || upload.error?.fields || {}
  const set = (field, value) => {
    setValues((v) => ({ ...v, [field]: value }))
    setEdited((s) => ({ ...s, [field]: true }))
    setSavedNote(null)
    if (shown[field]) setShown((s) => ({ ...s, [field]: null })) // an error clears on the first corrective keystroke
  }
  const blur = (field) => {
    setShown((s) => ({ ...s, [field]: fieldError(field, values[field]) }))
  }
  const focus = (field) => { if (shown[field]) setShown((s) => ({ ...s, [field]: null })) }
  const messageOf = (field) => shown[field] || (!edited[field] ? serverErrors[field] : null) || null

  const addTopic = (t) => {
    const v = String(t || "").trim().replace(/\s+/g, " ")
    if (!v || v.length > 60) return
    setValues((s) => (s.knows_about.some((x) => x.toLowerCase() === v.toLowerCase()) || s.knows_about.length >= 10 ? s : { ...s, knows_about: [...s.knows_about, v] }))
    setTopicDraft("")
    setSavedNote(null)
  }

  const changedFields = () => {
    const out = {}
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    const cleanLinks = values.same_as.map((u) => u.trim()).filter(Boolean)
    if (values.display_name.trim() !== initial.display_name) out.display_name = values.display_name.trim()
    if (values.bio.trim() !== initial.bio) out.bio = values.bio.trim()
    if (values.job_title.trim() !== initial.job_title) out.job_title = values.job_title.trim()
    if (!same(values.knows_about, initial.knows_about)) out.knows_about = values.knows_about
    if (!same(cleanLinks, initial.same_as)) out.same_as = cleanLinks
    if (values.works_for_site !== initial.works_for_site) out.works_for_site = values.works_for_site
    return out
  }

  const submit = (e) => {
    e.preventDefault()
    if (save.isPending) return
    const errors = Object.fromEntries(FIELDS.map((f) => [f, fieldError(f, values[f])]))
    setShown(errors)
    setEdited({})
    const first = FIELDS.find((f) => errors[f])
    if (first) { refs.current[first]?.focus(); refs.current[first]?.scrollIntoView?.({ block: "center" }); return }
    const fields = changedFields()
    if (!Object.keys(fields).length) { setSavedNote("Nothing changed: the profile already holds these values."); return }
    save.mutate({ userId: author.userId, fields, expectedHash: author.profileHash }, {
      onSuccess: (data) => {
        removeDraft(draftKey); setRestored(null)
        setSavedNote(data?.previewStarted ? "Saved to WordPress. Odito is planning the fixes again with this profile." : "Saved to WordPress.")
        onSaved?.(data)
      },
    })
  }

  const pickPhoto = (file) => {
    if (!file || upload.isPending) return
    upload.mutate({ userId: author.userId, expectedHash: author.profileHash, file }, {
      onSuccess: () => setSavedNote("Photo uploaded and saved. Odito is planning the fixes again."),
    })
    if (fileRef.current) fileRef.current.value = ""
  }

  const err = (field) => {
    const m = messageOf(field)
    return m ? <p id={`${ids}-${field}-error`} role="alert" className={ERROR_TEXT}>{m}</p> : null
  }
  const aria = (field, hint = true) => ({
    "aria-invalid": messageOf(field) ? "true" : undefined,
    "aria-describedby": messageOf(field) ? `${ids}-${field}-error` : hint ? `${ids}-${field}-hint` : undefined,
    className: `${INPUT} ${messageOf(field) ? "border-[#ff6080]" : "border-border"}`,
  })
  const actionError = describeAuthorFixError(save.error && !Object.keys(save.error.fields || {}).length ? save.error : upload.error && !Object.keys(upload.error.fields || {}).length ? upload.error : null)
  const suggestions = topicSuggestions.filter((t) => !values.knows_about.some((x) => x.toLowerCase() === t.toLowerCase()))

  return (
    <div className="space-y-4">
    <form onSubmit={submit} noValidate className="max-w-[72ch] space-y-4" data-testid={`author-profile-form-${author.userId}`} aria-labelledby={`${ids}-title`}>
      <h4 id={`${ids}-title`} className="text-[16px] font-semibold leading-[1.25] text-foreground">Profile of {author.displayName || "this author"}</h4>

      {restored && (
        <div className={`${INSET} flex flex-wrap items-center justify-between gap-2`} role="status" data-testid="profile-draft-restored">
          <p className={BODY}>
            Your unsaved changes from earlier are back.
            {restored.profileHash && restored.profileHash !== author.profileHash ? " The profile was also changed in WordPress since then, so check the fields before saving." : ""}
          </p>
          <button type="button" className={BTN} onClick={discardDraft}>Discard changes</button>
        </div>
      )}

      <div>
        <label htmlFor={`${ids}-display_name`} className={FIELD_LABEL}>Real name</label>
        <input id={`${ids}-display_name`} ref={(el) => { refs.current.display_name = el }} name="display_name" autoComplete="name" required value={values.display_name}
          onChange={(e) => set("display_name", e.target.value)} onBlur={() => blur("display_name")} onFocus={() => focus("display_name")} {...aria("display_name")} />
        {messageOf("display_name") ? err("display_name") : <p id={`${ids}-display_name-hint`} className={`${META} mt-1`}>Shown on the page and in the schema. Not a username like &quot;admin&quot;.</p>}
      </div>

      <div>
        <span className={FIELD_LABEL} id={`${ids}-photo-label`}>Photo</span>
        <div className="flex flex-wrap items-center gap-3">
          {author.photo?.url
            ? <img src={author.photo.url} alt={author.displayName || "Author photo"} width={56} height={56} className="size-14 rounded-full border border-border object-cover" />
            : <span className="flex size-14 items-center justify-center rounded-full border border-dashed border-border text-center text-[12px] leading-[1.2] text-muted-foreground">No photo</span>}
          <input ref={fileRef} id={`${ids}-photo`} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-labelledby={`${ids}-photo-label`} aria-describedby={`${ids}-photo-hint`}
            onChange={(e) => pickPhoto(e.target.files?.[0])} />
          <button type="button" className={BTN} onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
            {slowUpload ? <><Loader2 size={16} className={SPIN} aria-hidden="true" /> Uploading photo…</> : <><Upload size={16} aria-hidden="true" /> {author.photo?.uploaded ? "Replace photo" : "Upload photo"}</>}
          </button>
        </div>
        {upload.error?.fields?.photo
          ? <p role="alert" className={ERROR_TEXT}>{upload.error.fields.photo}</p>
          : <p id={`${ids}-photo-hint`} className={`${META} mt-1`}>A real photo of the author: JPEG, PNG or WEBP, at least 96×96 pixels, up to 8MB. It goes to your media library.</p>}
      </div>

      <div>
        <label htmlFor={`${ids}-job_title`} className={FIELD_LABEL}>Job title</label>
        <input id={`${ids}-job_title`} ref={(el) => { refs.current.job_title = el }} name="job_title" autoComplete="organization-title" value={values.job_title}
          onChange={(e) => set("job_title", e.target.value)} onBlur={() => blur("job_title")} onFocus={() => focus("job_title")} {...aria("job_title")} />
        {messageOf("job_title") ? err("job_title") : <p id={`${ids}-job_title-hint`} className={`${META} mt-1`}>For example: Ophthalmologist, SEO Lead.</p>}
      </div>

      <div>
        <label htmlFor={`${ids}-bio`} className={FIELD_LABEL}>Short bio</label>
        <textarea id={`${ids}-bio`} ref={(el) => { refs.current.bio = el }} name="bio" rows={3} value={values.bio}
          onChange={(e) => set("bio", e.target.value)} onBlur={() => blur("bio")} onFocus={() => focus("bio")} {...aria("bio")} />
        {messageOf("bio") ? err("bio") : <p id={`${ids}-bio-hint`} className={`${META} mt-1`}>Who they are and what they know, in at least 6 words. {values.bio.length}/1000</p>}
      </div>

      <div>
        <label htmlFor={`${ids}-topic`} className={FIELD_LABEL}>Topics they know well</label>
        {values.knows_about.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-2" aria-label="Topics added">
            {values.knows_about.map((t) => (
              <li key={t} className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted pl-3 text-[14px] text-foreground">
                {t}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a78bfa]" aria-label={`Remove topic ${t}`}
                      onClick={() => { setValues((s) => ({ ...s, knows_about: s.knows_about.filter((x) => x !== t) })); setSavedNote(null) }}>
                      <X size={16} aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="text-[12px] motion-reduce:animate-none">Remove topic {t}</TooltipContent>
                </Tooltip>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <input id={`${ids}-topic`} value={topicDraft} maxLength={60} aria-describedby={`${ids}-topic-hint`} className={`${INPUT} border-border`}
            onChange={(e) => setTopicDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTopic(topicDraft) } }} />
          <button type="button" className={`${BTN} shrink-0`} onClick={() => addTopic(topicDraft)}><Plus size={16} aria-hidden="true" /> Add topic</button>
        </div>
        <p id={`${ids}-topic-hint`} className={`${META} mt-1`}>Up to 10. Odito never adds topics on its own.</p>
        {suggestions.length > 0 && (
          <div className="mt-2" data-testid="topic-examples">
            <p className={META}>Examples from this post&apos;s categories (add only the ones that are true):</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {suggestions.map((t) => (
                <button key={t} type="button" className="min-h-[44px] rounded-lg border border-dashed border-border px-3 text-[14px] text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a78bfa]" onClick={() => addTopic(t)}>Add &ldquo;{t}&rdquo;</button>
              ))}
            </div>
          </div>
        )}
      </div>

      <fieldset>
        <legend className={FIELD_LABEL}>Profile links</legend>
        <div className="space-y-2">
          {values.same_as.map((u, i) => (
            <div key={i} className="flex gap-2">
              <label htmlFor={`${ids}-link-${i}`} className="sr-only">Profile link {i + 1}</label>
              <input id={`${ids}-link-${i}`} ref={i === 0 ? (el) => { refs.current.same_as = el } : undefined} type="url" inputMode="url" autoComplete="url" value={u}
                onChange={(e) => set("same_as", values.same_as.map((x, n) => (n === i ? e.target.value : x)))} onBlur={() => blur("same_as")} onFocus={() => focus("same_as")}
                {...aria("same_as")} />
              {values.same_as.length > 1 && (
                <IconButton label={`Remove profile link ${i + 1}`} onClick={() => set("same_as", values.same_as.filter((_, n) => n !== i))}><X size={16} aria-hidden="true" /></IconButton>
              )}
            </div>
          ))}
        </div>
        {messageOf("same_as") ? err("same_as") : <p id={`${ids}-same_as-hint`} className={`${META} mt-1`}>The author&apos;s own pages elsewhere, such as LinkedIn or a professional directory.</p>}
        {values.same_as.length < 10 && (
          <button type="button" className={`${BTN} mt-2`} onClick={() => set("same_as", [...values.same_as, ""])}><Plus size={16} aria-hidden="true" /> Add a link</button>
        )}
      </fieldset>

      <div>
        <label className="flex min-h-[44px] cursor-pointer items-start gap-2 py-2 text-[14px] leading-[1.5] text-foreground">
          <input type="checkbox" className="mt-1 size-4 shrink-0 accent-[#7730ed]" checked={values.works_for_site} onChange={(e) => { setValues((s) => ({ ...s, works_for_site: e.target.checked })); setSavedNote(null) }}
            aria-describedby={`${ids}-works-hint`} />
          <span>This author works for {siteName || "this site"}</span>
        </label>
        <p id={`${ids}-works-hint`} className={`${META} ml-6`}>Links the author to your organization in the schema. Leave it unticked for guest authors.</p>
      </div>

      {actionError && <ErrorNotice info={actionError}
        onReload={save.error?.code === "PROFILE_CHANGED" ? () => { save.reset(); onSaved?.(null) } : undefined} reloadLabel="Reload profile" />}

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className={PRIMARY}>
          {slowSave ? <><Loader2 size={16} className={SPIN} aria-hidden="true" /> Saving profile…</> : "Save profile"}
        </button>
        {savedNote && <p role="status" className={META} data-testid="profile-saved">{savedNote}</p>}
      </div>
    </form>

      <div className={`${INSET} flex max-w-[72ch] items-start justify-between gap-4`} data-testid="author-box-setting">
        <div>
          <p id={`${ids}-box-label`} className="text-[14px] font-semibold text-foreground">Odito author box</p>
          <p className={META}>{author.authorBox ? "On: the photo, name and bio show under this author's posts." : "Off. Turn it on to show the photo, name and bio under this author's posts (needs a saved bio)."}</p>
          {box.error && <p role="alert" className={ERROR_TEXT}>{box.error.fields?.bio || box.error.message}</p>}
        </div>
        <Switch checked={author.authorBox} disabled={box.isPending} aria-labelledby={`${ids}-box-label`} className="mt-1 shrink-0"
          onCheckedChange={(v) => box.mutate({ userId: author.userId, enabled: v })} />
      </div>
    </div>
  )
}

const AuthorProfileForm = memo(function AuthorProfileForm({ projectId, taskId, onSaved }) {
  const profile = useAuthorProfile(projectId, taskId, { enabled: !!taskId })
  const error = profile.isError ? describeAuthorFixError(profile.error) : null
  const slowLoad = useAfterDelay(profile.isLoading)
  return (
    <section className={CARD} aria-labelledby="author-profile-title" data-testid="author-profile">
      <h3 id="author-profile-title" className={`${LABEL} mb-1`}>Complete your author profile</h3>
      <p className={`${BODY} mb-4 max-w-[72ch]`}>Odito never invents an author&apos;s name, role or expertise. What you enter here is saved to the author&apos;s WordPress profile, then Odito plans the fixes again with it.</p>
      {profile.isLoading && slowLoad && (
        <div className="space-y-2" role="status" aria-label="Loading the author profile" data-testid="author-profile-loading">
          {[0, 1, 2].map((i) => <div key={i} className="h-11 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />)}
        </div>
      )}
      {error && <ErrorNotice info={error} onRetry={() => profile.refetch()} retryLabel="Load the profile again" />}
      {profile.data && profile.data.authors.length === 0 && <p className={BODY}>This post has no WordPress author. Set one in the post editor, then preview the fixes again.</p>}
      {profile.data?.authors.map((a) => (a.editable
        ? <AuthorForm key={a.userId} projectId={projectId} taskId={taskId} author={a} topicSuggestions={profile.data.topicSuggestions} siteName={profile.data.siteName} onSaved={(d) => { if (!d) profile.refetch(); onSaved?.(d) }} />
        : <p key={a.userId} className={BODY} data-testid="author-not-editable">The WordPress account connected to Odito cannot edit {a.displayName || "this author"}&apos;s profile. Connect WordPress with an administrator account, or edit the profile in WordPress under Users.</p>
      ))}
    </section>
  )
})

export default AuthorProfileForm
