"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useProject } from "@/contexts/ProjectContext"
import { useGoogleAioSummary, useGoogleAioRun, useCancelGoogleAioRun, useGoogleAioLiveProgress } from "@/hooks/useGoogleAioVisibility"
import { useApprovedQuestionSet, useBusinessProfile } from "@/hooks/useAiVisibilityQuestions"
import { Button } from "@/components/ui/button"
import { PageHeader, Panel, EmptyState, ErrorNote, Notice, PageSkeleton, Figure, StatusMark } from "../shared/parts"
import ProfileDialog from "../shared/profile/ProfileDialog"
import LiveRunProgress from "./LiveRunProgress"
import RunDialog from "./RunDialog"
import QuestionResultsTable from "./QuestionResultsTable"
import AioMetricBoxes from "./AioMetricBoxes"
import ClaudeMetricBoxes from "./ClaudeMetricBoxes"
import AutoStatusCard from "./AutoStatusCard"
import VisibilityHeadline from "./VisibilityHeadline"
import TrendPanel from "./TrendPanel"
import EditQuestionsDialog from "./EditQuestionsDialog"
import {
  PAGE_BASE, runSize, limitText, LIMITATION_TEXT, METRIC_HELP, DEVICES, errorText, formatCost, formatDateTime, isActiveStatus,
} from "./format"

export function NoProject() {
  return <EmptyState title="Select a project">Choose a project in the sidebar to see how Google's AI Overviews treat it.</EmptyState>
}

function MetricHelp() {
  return (
    <details className="rounded-[14px] border border-line bg-card px-4 py-3 text-[13px]">
      <summary className="cursor-pointer font-bold">What these numbers mean</summary>
      <dl className="mt-3 space-y-2 text-text-soft">
        <div><dt className="font-bold text-foreground">AI Overviews shown</dt><dd>{METRIC_HELP.aiOverview}</dd></div>
        <div><dt className="font-bold text-foreground">Names your business</dt><dd>{METRIC_HELP.brandMention}</dd></div>
        <div><dt className="font-bold text-foreground">Links to your website</dt><dd>{METRIC_HELP.websiteCitation}</dd></div>
        <div><dt className="font-bold text-foreground">Unique cited pages</dt><dd>{METRIC_HELP.uniquePages}</dd></div>
        <div><dt className="font-bold text-foreground">Questions processed</dt><dd>{METRIC_HELP.questions}</dd></div>
      </dl>
    </details>
  )
}

function Competitors({ overview }) {
  const list = overview.competitors || []
  if (!list.length) return null
  return (
    <Panel title="Competitor visibility" description="Competitors saved for this business, in the same overviews. Being named and being linked are different things, so they are counted separately.">
      <table className="w-full text-left text-sm">
        <thead className="text-[11px] uppercase tracking-[0.05em] text-text-faint"><tr><th className="py-2 pr-3 font-extrabold">Competitor</th><th className="py-2 pr-3 font-extrabold">Named in overviews</th><th className="py-2 font-extrabold">Linked in sources</th></tr></thead>
        <tbody className="divide-y divide-line-row">
          {list.map((c) => (
            <tr key={c.name}>
              <td className="py-2 pr-3">{c.name}</td>
              <td className="py-2 pr-3 tabular-nums">{c.mentions?.denominator ? `${c.mentions.count} of ${c.mentions.denominator}` : "—"}</td>
              <td className="py-2 tabular-nums">{c.citations?.denominator ? `${c.citations.count} of ${c.citations.denominator}` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}

export default function GoogleAioDashboard() {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  const { data: summary, isLoading, error } = useGoogleAioSummary(projectId)
  const { data: approvedData, isLoading: approvedLoading } = useApprovedQuestionSet(projectId)
  const { data: profileData } = useBusinessProfile(projectId)
  const live = useGoogleAioLiveProgress(projectId)
  const cancel = useCancelGoogleAioRun(projectId)
  const [profileOpen, setProfileOpen] = useState(false)
  const [runOpen, setRunOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  const overview = summary?.data?.overview || null
  const active = summary?.data?.active || null
  const latest = summary?.data?.latest || null
  const auto = summary?.data?.auto || null
  const limit = summary?.data?.limit || null
  const approved = approvedData?.data || null
  const { data: runData } = useGoogleAioRun(projectId, overview?.runId)
  const run = runData?.data || null
  const profile = profileData?.data

  // The page buttons live in the shell header; they are memoised so the header is not re-applied on every render.
  const size = runSize(approved)
  const automatic = Boolean(approved?.automatic)
  const inFlight = Boolean(active && isActiveStatus(active.status))
  const headerActions = useMemo(() => (
    <>
      <Button variant="outline" onClick={() => setProfileOpen(true)}>Business profile</Button>
      {automatic ? <Button variant="outline" onClick={() => setEditOpen(true)}>Edit questions</Button> : <Button variant="outline" asChild><Link href={`${PAGE_BASE}/questions`}>Questions</Link></Button>}
      <Button variant="accent" onClick={() => setRunOpen(true)} disabled={!approved || inFlight || limit?.reached}>{inFlight ? "Run in progress" : `Run ${size} questions`}</Button>
    </>
  ), [approved, automatic, size, inFlight, limit?.reached])

  if (!projectId) return <NoProject />
  if (isLoading || approvedLoading) return <PageSkeleton />

  const newerApproved = approved && overview && approved.version !== overview.questionSetVersion
  // While the automatic check is on its way, or waits for an answer, its own card says so: no "set this up yourself" next to it.
  const autoBusy = Boolean(auto && ["waiting", "working", "delayed", "needs_input"].includes(auto.status))
  const failedLatest = latest && !overview && latest.status !== "completed" ? latest : null

  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader
        title="AI Visibility"
        description="Whether AI answers from Google and Claude name your business and link to your website."
        actions={headerActions}
      />

      {error ? <ErrorNote>Could not load visibility results. Try again shortly.</ErrorNote> : null}
      {cancel.error ? <ErrorNote>{cancel.error.message || "Could not cancel the run."}</ErrorNote> : null}
      {profile?.completeness?.conflicts?.length ? (
        <ErrorNote>Two different cities are on record for this project. <button type="button" className="underline underline-offset-2" onClick={() => setProfileOpen(true)}>Confirm the target city</button> so Google is searched from the right place.</ErrorNote>
      ) : null}

      <AutoStatusCard projectId={projectId} auto={auto} running={inFlight} />
      {limit?.reached && !inFlight ? <Notice tone="warn">{limitText("ACCOUNT_DAILY_LIMIT")} You can start a run again {formatDateTime(limit.availableAt)}.</Notice> : null}

      {inFlight ? <LiveRunProgress active={active} live={live} onCancel={(id) => cancel.mutate(id)} cancelling={cancel.isPending} /> : null}

      {!overview && autoBusy ? null : !overview ? (
        <EmptyState
          title="No Google AI Overview run yet"
          action={approved ? <Button onClick={() => setRunOpen(true)} disabled={inFlight}>Run {size} questions</Button> : <Button asChild><Link href={`${PAGE_BASE}/questions`}>Set up questions</Link></Button>}
        >
          {approved
            ? `Odito will search Google for ${size} of your approved questions and record what Google shows. Nothing is estimated before the first run.`
            : "Confirm your business profile, generate a question set and approve it. Then Odito asks Google those questions."}
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-text-faint">
            <StatusMark status={overview.status} />
            <span>{overview.trigger === "manual" || !overview.trigger ? "Last run" : "Last automatic run"} {formatDateTime(overview.completedAt)}</span>
            <span>Questions v{overview.questionSetVersion}</span>
            {overview.location ? <span>{overview.location.name} · {DEVICES[overview.location.device] || overview.location.device}</span> : null}
            <Link href={`${PAGE_BASE}/history`} className="font-bold text-indigo underline-offset-4 hover:underline">History</Link>
          </div>
          {overview.partial ? <Notice tone="warn">{overview.questionsAnswered} of {overview.questionsPlanned} questions were searched ({[overview.questionsFailed ? `${overview.questionsFailed} failed` : null, overview.questionsSkipped ? `${overview.questionsSkipped} not sent` : null, overview.questionsCancelled ? `${overview.questionsCancelled} cancelled` : null].filter(Boolean).join(", ")}). The figures use only the searched ones; failed or unsent questions are not counted as "no AI Overview".</Notice> : null}
          {newerApproved ? <Notice tone="warn">Questions v{approved.version} are now approved, but these results come from v{overview.questionSetVersion}.</Notice> : null}
          {run?.failureCode && run.status !== "completed" ? <ErrorNote>{errorText(run.failureCode)}</ErrorNote> : null}
          {failedLatest ? <ErrorNote>{errorText(failedLatest.failureCode) || "The latest run failed."}</ErrorNote> : null}

          <VisibilityHeadline overview={overview} />
          {(overview.comparableRuns ?? 0) >= 3 ? <TrendPanel projectId={projectId} version={overview.questionSetVersion} /> : null}
          <AioMetricBoxes overview={overview} />
          <ClaudeMetricBoxes claude={overview.claude} />
          <MetricHelp />
          {(overview.limitations || []).filter((l) => LIMITATION_TEXT[l] && !(l === "NO_KNOWN_COMPETITORS" && overview.companies?.length)).map((l) => <Notice key={l}>{LIMITATION_TEXT[l]}</Notice>)}
          <QuestionResultsTable projectId={projectId} runId={overview.runId} busy={inFlight} />
          <Competitors overview={overview} />
          {auto?.nextRepeatAt ? <p className="m-0 text-[13px] text-text-soft">Next automatic check: {new Date(auto.nextRepeatAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}, if you still use this project.</p> : null}
          <p className="m-0 text-[12px] text-text-faint tabular-nums">Provider cost of this run: {overview.claude ? `Google ${formatCost(overview.cost)} · Claude ${formatCost(overview.claude.cost)}` : formatCost(overview.cost)}</p>
        </>
      )}
      {!overview && failedLatest ? <ErrorNote>{errorText(failedLatest.failureCode) || "The latest run failed."}</ErrorNote> : null}

      {overview ? <p className="m-0 max-w-3xl text-[12px] text-text-faint">
        A sample of what these AI services answered, collected through a data provider. Answers vary by place, device and over time, and can differ from what you see in the Claude app. A change between runs does not by itself show what caused it.
      </p> : null}

      <RunDialog open={runOpen} onOpenChange={setRunOpen} projectId={projectId} active={active} onEditProfile={() => { setRunOpen(false); setProfileOpen(true) }} />
      {automatic ? <EditQuestionsDialog open={editOpen} onOpenChange={setEditOpen} projectId={projectId} set={approved} /> : null}
      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} projectId={projectId} showGenerate={false} />
    </div>
  )
}
