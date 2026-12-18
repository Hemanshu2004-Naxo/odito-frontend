"use client"

import { useMemo } from "react"
import { useAISOHub, useAISOHubIssues } from "@/hooks/useDashboardQueries"
import { usePageHeader } from "@/components/layout/page-header-context"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { cn } from "@/lib/utils"
import { Skel } from "../domain-overview/SectionState"
import { HeadRow, HubSection, IssueRows, ResultPill, ScoreBox, SummaryBanner, scoreTone } from "./HubParts"
import { LLMS, buildAisoSummary, buildBotRows, buildPillars, countAllowed } from "./aiso/aisoView"

/**
 * AISO (design reference "AI search — AISO"): can AI systems read and quote your site? Everything comes from the stored AI audit:
 *  - five key-number boxes (AISO score, crawlability, citability, authority, AI crawlers allowed);
 *  - a tone banner from the stored figures;
 *  - "Which AI crawlers can read your site": robots.txt result per crawler + the llms.txt line (the reference's per-crawler
 *    page-load test is not run by the audit, so that column is left out);
 *  - "What makes up your score": the four areas with their score bar and the audit's issues in each, opening to the fix.
 * Viewing it reads saved results only.
 */

const issueHref = (ruleId) => `/app/aiso?issue=${encodeURIComponent(ruleId)}`
const BOT_COLS = "minmax(0, 1fr) 170px 160px 130px"
const BOT_STATUS = { allowed: ["Allowed", "good"], blocked: ["Blocked", "bad"], unknown: ["Not checked", "none"] }

function BotsTable({ rows }) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[720px]" data-testid="aiso-bots">
        <HeadRow cols={BOT_COLS} columns={["AI tool", "Crawler", "Used for", "robots.txt"]} />
        {rows.map((b) => {
          const [label, tone] = BOT_STATUS[b.status]
          return (
            <div key={b.key} className="grid items-center gap-3 border-t border-line-row px-[18px] py-[11px]" style={{ gridTemplateColumns: BOT_COLS }} data-testid="aiso-bot-row">
              <span className="flex items-center gap-2.5">
                {b.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={encodeURI(b.logo)} alt="" width={30} height={30} loading="lazy" decoding="async" className="size-[30px] shrink-0 rounded-[8px] border border-line bg-white object-contain p-[3px]" />
                ) : (
                  <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-[13px] font-extrabold text-white" style={{ background: b.color }} aria-hidden>{b.tool.charAt(0)}</span>
                )}
                <strong className="text-[14px]">{b.tool}</strong>
              </span>
              <code className="font-mono text-[12px]">{b.bot}</code>
              <span className="text-[12px] text-text-soft">{b.use}</span>
              <span><ResultPill tone={tone}>{label}</ResultPill></span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const BAR = { good: "var(--good)", warn: "var(--fair)", bad: "var(--poor)", none: "var(--track)" }
const INK = { good: "text-good-ink-strong", warn: "text-fair-ink", bad: "text-poor-ink", none: "text-text-faint" }

function PillarsList({ pillars }) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[720px]" data-testid="aiso-pillars">
        {pillars.map((p, n) => {
          const tone = scoreTone(p.score)
          const checks = p.passed !== null && p.failed !== null && p.passed + p.failed > 0 ? `${p.passed} of ${p.passed + p.failed} checks passed` : null
          return (
            <div key={p.key} data-testid="aiso-pillar">
              <div className={cn("flex items-center gap-3 bg-indigo-surface/40 px-[18px] py-3", n > 0 && "border-t border-line")}>
                <strong className="flex-1 text-[14px]">
                  {p.label} <span className="text-[12px] font-semibold text-text-faint">· {p.question}</span>
                </strong>
                {checks ? <span className="text-[12px] text-text-faint">{checks}</span> : null}
                <span className="block h-2 w-40 rounded-[4px] bg-track" aria-hidden>
                  <span className="block h-2 rounded-[4px]" style={{ width: `${typeof p.score === "number" ? Math.max(2, p.score) : 0}%`, background: BAR[tone] }} />
                </span>
                <strong className={cn("w-10 text-right text-[16px] tabular-nums", INK[tone])}>{p.score ?? "—"}</strong>
              </div>
              {p.issues.length ? (
                <IssueRows issues={p.issues} issueHref={issueHref} source="AISO" indent />
              ) : (
                <p className="m-0 border-t border-line-row py-[11px] pl-[30px] pr-[18px] text-[13px] font-semibold text-good-ink-strong">No issues in this area.</p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function AISOHubPageContent({ projectId }) {
  const hubQ = useAISOHub(projectId)
  const issuesQ = useAISOHubIssues(projectId)
  const hub = hubQ.data?.data ?? null
  const issues = issuesQ.data?.data?.issues
  const botRows = useMemo(() => buildBotRows(hub?.bots), [hub])
  const pillars = useMemo(() => buildPillars(hub, issues), [hub, issues])
  const allowed = countAllowed(botRows)
  const llms = hub?.bots?.llms_txt ?? null
  const score = hub ? hub.hero?.aiso ?? hub.aiso_score ?? null : null
  const summary = buildAisoSummary({ score, botRows, pillars, llms })

  const header = useMemo(() => ({
    title: "AISO",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "AI search", href: "/app/google-ai-overview" }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="aiso-meta">
        <span className="block">AI Search Optimisation</span>
        <span className="block">Can AI systems read and quote your site?</span>
      </span>
    ),
  }), [])
  usePageHeader(header)

  if (hubQ.isLoading) {
    return (
      <div className="flex flex-col gap-[18px]" aria-busy="true">
        <StatGrid label="Key numbers">{Array.from({ length: 5 }, (_, i) => <Skel key={i} className="h-[118px] rounded-stat" />)}</StatGrid>
        <Skel className="h-14 w-full rounded-[16px]" />
        <Skel className="h-72 w-full rounded-section" />
      </div>
    )
  }
  // A failed read must never look like "no audit yet". A failed background refetch keeps the stored result on screen.
  if (hubQ.isError && !hub) {
    return <p role="alert" className="rounded-[12px] border border-poor-border bg-poor-surface-soft px-4 py-3 text-[13px] text-poor-ink">The AISO results could not be loaded. Please try again.</p>
  }
  if (!hub) {
    return <p className="rounded-section border border-dashed border-line bg-card p-8 text-[14px] text-text-soft">No AISO results yet for this project. They appear after the next audit.</p>
  }

  const llmsInfo = LLMS[llms] ?? null
  const allowedTone = allowed ? (allowed.allowed === allowed.total ? "var(--blue)" : allowed.allowed === 0 ? "var(--poor)" : "var(--fair)") : "var(--ink)"
  return (
    <div className="flex flex-col gap-[18px]">
      <StatGrid label="Key numbers" className="[&>*]:min-w-0" testId="aiso-kpis">
        <ScoreBox label="AISO score" score={score} asTag sub="Readable by AI systems" testId="aiso-kpi-score" />
        <ScoreBox label="Crawlability" score={pillars[0].score} sub="AI bots can reach your pages" testId="aiso-kpi-crawl" />
        <ScoreBox label="Citability" score={pillars[1].score} sub="Content is easy to quote" testId="aiso-kpi-cite" />
        <ScoreBox label="Authority" score={pillars[2].score} sub="Who wrote it, and when" testId="aiso-kpi-auth" />
        <div className="grid" data-testid="aiso-kpi-bots">
          <StatBox label="AI crawlers allowed" value={allowed ? `${allowed.allowed} / ${allowed.total}` : "—"} accent={allowedTone} sub="In your robots.txt" />
        </div>
      </StatGrid>

      {summary ? <SummaryBanner tone={summary.tone} testId="aiso-summary">{summary.text}</SummaryBanner> : null}

      <HubSection title="Which AI crawlers can read your site" description="From your robots.txt in the latest audit" label="AI crawler access" testId="aiso-bots-card">
        <BotsTable rows={botRows} />
        {llmsInfo ? (
          <div
            className={cn("border-t border-line px-[18px] py-3 text-[12px]", llmsInfo.tone === "good" ? "bg-good-surface text-good-ink-strong" : llmsInfo.tone === "warn" ? "bg-fair-surface text-fair-ink" : "bg-poor-surface-soft text-poor-ink")}
            data-testid="aiso-llms"
          >
            <strong>llms.txt: {llmsInfo.label}.</strong>{" "}
            {llms === "optimized" ? "AI tools get a short, correct map of your key pages." : llms === "warning" ? "It no longer matches your site; update the pages it lists." : "An llms.txt file gives AI tools a short map of your most important pages."}
          </div>
        ) : null}
      </HubSection>

      <HubSection title="What makes up your score" description="Click an issue for details" label="AISO checks" testId="aiso-pillars-card">
        {issuesQ.isError && !issues ? <p role="alert" className="m-0 border-b border-line px-[18px] py-3 text-[13px] text-poor-ink">The issue list could not be loaded; area scores are still shown.</p> : null}
        {issuesQ.isLoading ? <div className="p-[18px]"><Skel className="h-48 w-full" /></div> : <PillarsList pillars={pillars} />}
      </HubSection>

      <p className="m-0 text-[12px] text-text-faint">
        From the latest AI audit{hub.computed_at ? ` (${new Date(hub.computed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })})` : ""}: robots.txt, llms.txt and page structure checks on {hub.pages_scored ?? "your"} scored pages.
      </p>
    </div>
  )
}
