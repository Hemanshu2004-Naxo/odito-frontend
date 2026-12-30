"use client"

import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { cn } from "@/lib/utils"
import { AskAgentButton } from "@/components/dashboard/agent/AskAgent"
import { METRIC_BY_KEY, formatMetricValue, formatThreshold, metricStatus, metricValue } from "@/lib/pagespeed/metrics"

/**
 * The reference's ("Site audit — Performance") top of the page, built ONLY from the stored scan (no request): the five key-number boxes, the Core Web
 * Vitals meters of the chosen device, and the mobile-vs-desktop metric table. A value the scan does not have is shown as "N/A", never as 0.
 */

const band = (score) => (score >= 90 ? { word: "Good", tone: "good" } : score >= 50 ? { word: "Needs work", tone: "fair" } : { word: "Poor", tone: "poor" })
const TONE = {
  good: { accent: "var(--good)", ink: "text-good-ink-strong", delta: "text-good-ink-strong" },
  fair: { accent: "var(--fair)", ink: "text-fair-ink", delta: "text-fair-ink" },
  poor: { accent: "var(--poor)", ink: "text-poor-ink", delta: "text-poor-ink" },
}
const STATUS_TONE = { good: "good", needs_improvement: "fair", poor: "poor" }
const STATUS_WORD = { good: "Good", needs_improvement: "Needs work", poor: "Poor", missing: "No data" }
const score = (d) => (d ? Math.round(d.performance_score ?? d.performance ?? 0) : null)

/** The three Core Web Vitals (LCP, TBT standing in for INP, CLS) of a device: passed only when all three are good. */
export function cwvOf(device) {
  const keys = ["lcp", "tbt", "cls"]
  const statuses = keys.map((k) => metricStatus(k, metricValue(device, k)))
  const known = statuses.filter((s) => s !== "missing")
  return {
    statuses,
    passed: known.length === keys.length && known.every((s) => s === "good"),
    known: known.length === keys.length,
    failing: keys.filter((k, i) => statuses[i] !== "good" && statuses[i] !== "missing").map((k) => METRIC_BY_KEY[k].short),
  }
}

/** Scrolls to the Core Web Vitals meters (the details behind the load and Core Web Vitals boxes). */
const showMeters = () => {
  if (typeof document === "undefined") return
  requestAnimationFrame(() => document.querySelector('[data-testid="ps-cwv"]')?.scrollIntoView?.({ behavior: "smooth", block: "start" }))
}

export function PerfKpis({ data, device, onDevice }) {
  const mobile = data?.mobile ?? null
  const desktop = data?.desktop ?? null
  const cur = device === "desktop" ? desktop : mobile
  const cwv = cwvOf(cur)
  const box = (key, label, d) => {
    const s = score(d)
    const b = s === null ? null : band(s)
    const t = b ? TONE[b.tone] : null
    return (
      <StatBox
        key={key}
        testId={`ps-kpi-${key}`}
        label={label}
        value={s === null ? "N/A" : s}
        unit={s === null ? undefined : "/ 100"}
        valueClassName={t?.ink}
        delta={b ? b.word : "Not scanned"}
        deltaClassName={t?.delta}
        sub={d?.tested_at ? undefined : "Tap to view"}
        accent={t?.accent ?? "var(--line-strong)"}
        pressed={device === key}
        tag={device === key ? "Showing" : undefined}
        onClick={() => onDevice(key)}
      />
    )
  }
  const lcp = (d) => {
    const v = metricValue(d, "lcp")
    const st = metricStatus("lcp", v)
    return { v, st, tone: TONE[STATUS_TONE[st]] }
  }
  const lm = lcp(mobile)
  const ld = lcp(desktop)
  return (
    <StatGrid label="Key numbers" className="[&>*]:min-w-0" testId="ps-kpis">
      {box("mobile", "Mobile score", mobile)}
      {box("desktop", "Desktop score", desktop)}
      <StatBox
        testId="ps-kpi-lcp-mobile"
        label="Mobile load (LCP)"
        value={formatMetricValue("lcp", lm.v).replace(" s", "s")}
        valueClassName={lm.tone?.ink}
        delta={lm.st === "missing" ? "No data" : `${STATUS_WORD[lm.st]}${lm.st === "good" ? "" : ` · target ${formatThreshold("lcp", "good").replace(" s", "s")}`}`}
        deltaClassName={lm.tone?.delta}
        sub="Main content appears"
        accent={lm.tone?.accent ?? "var(--line-strong)"}
        ariaLabel="Mobile load: show the mobile Core Web Vitals"
        onClick={() => { onDevice("mobile"); showMeters() }}
      />
      <StatBox
        testId="ps-kpi-lcp-desktop"
        label="Desktop load (LCP)"
        value={formatMetricValue("lcp", ld.v).replace(" s", "s")}
        valueClassName={ld.tone?.ink}
        delta={ld.st === "missing" ? "No data" : `${STATUS_WORD[ld.st]}${ld.st === "good" ? "" : ` · target ${formatThreshold("lcp", "good").replace(" s", "s")}`}`}
        deltaClassName={ld.tone?.delta}
        sub="Main content appears"
        accent={ld.tone?.accent ?? "var(--line-strong)"}
        ariaLabel="Desktop load: show the desktop Core Web Vitals"
        onClick={() => { onDevice("desktop"); showMeters() }}
      />
      <StatBox
        testId="ps-kpi-cwv"
        label="Core Web Vitals"
        value={!cur || !cwv.known ? "N/A" : cwv.passed ? "Passed" : "Failed"}
        valueClassName={cwv.known ? (cwv.passed ? "text-good-ink-strong" : "text-poor-ink") : undefined}
        delta={device === "mobile" ? "Mobile" : "Desktop"}
        sub={!cwv.known ? "Not enough lab data" : cwv.passed ? "All three are good" : `${cwv.failing.join(", ")} not good`}
        accent={cwv.known ? (cwv.passed ? "var(--good)" : "var(--poor)") : "var(--line-strong)"}
        ariaLabel="Core Web Vitals: show the three meters"
        onClick={showMeters}
      />
    </StatGrid>
  )
}

const TIPS = {
  lcp: { poor: "Poor: visitors wait a long time for the main banner. Compress and resize the hero image first.", needs_improvement: "Close. A smaller hero image and a faster server will get this to good.", good: "Good. Keep the hero image small." },
  tbt: { poor: "Scripts freeze the page, so taps and clicks do not respond. Unused JavaScript and third-party widgets are the usual cause.", needs_improvement: "Some scripts still block the page. Remove or delay the heaviest ones.", good: "Good. The page responds quickly." },
  cls: { poor: "The page jumps around while loading. Give images and embeds a fixed size.", needs_improvement: "A little jumping. Reserve space for images, ads and embeds.", good: "Good: the page barely moves while loading. Nothing to do." },
}
const MAX = { lcp: 10, tbt: 2000, cls: 0.5 }
const SURFACE = {
  good: { bg: "bg-good-surface", bd: "border-good-border", ink: "text-good-ink-strong" },
  needs_improvement: { bg: "bg-fair-surface-soft", bd: "border-fair-border", ink: "text-fair-ink" },
  poor: { bg: "bg-poor-surface-soft", bd: "border-poor-border", ink: "text-poor-ink" },
  missing: { bg: "bg-zebra", bd: "border-line", ink: "text-text-faint" },
}

/** Core Web Vitals meters: the value on a good / needs-work / poor bar, with Google's thresholds under it. */
export function CwvMeters({ device, deviceName }) {
  const cwv = cwvOf(device)
  return (
    <section aria-label="Core Web Vitals" className="flex flex-col gap-3.5 rounded-[22px] border border-line bg-card p-5" data-testid="ps-cwv">
      <div className="flex flex-wrap items-baseline justify-between gap-2.5">
        <div className="flex flex-col gap-0.5">
          <h2 className="m-0 text-[18px]">Core Web Vitals · {deviceName}</h2>
          <span className="text-[12px] text-text-faint">The speed signals Google uses for ranking · blocking time stands in for INP in a lab test</span>
        </div>
        <span className={cn("rounded-full px-3 py-[5px] text-[13px] font-extrabold", !cwv.known ? "bg-track text-text-soft" : cwv.passed ? "bg-good-surface-strong text-good-ink-strong" : "bg-poor-surface text-poor-ink")} data-testid="ps-cwv-verdict">
          {!cwv.known ? "Not enough data" : cwv.passed ? "Passed" : "Not passed"}
        </span>
      </div>
      <div className="grid gap-3.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))" }}>
        {["lcp", "tbt", "cls"].map((k) => {
          const m = METRIC_BY_KEY[k]
          const v = metricValue(device, k)
          const st = metricStatus(k, v)
          const S = SURFACE[st]
          const max = MAX[k]
          const g = (m.good / max) * 100
          const n = ((m.poor - m.good) / max) * 100
          const mark = v === null ? null : Math.min(98, (Number(v) / max) * 100)
          return (
            <div key={k} className={cn("flex flex-col gap-2.5 rounded-[16px] border p-4", S.bg, S.bd)} data-testid={`ps-cwv-${k}`} data-status={st}>
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[14px]">{m.label}</strong>
                <span className={cn("rounded-full px-2 py-[3px] text-[11px] font-extrabold text-white", st === "good" ? "bg-good" : st === "poor" ? "bg-poor" : st === "missing" ? "bg-muted-pill" : "bg-fair")}>{STATUS_WORD[st]}</span>
              </div>
              <span className={cn("text-[36px] font-extrabold leading-none tracking-[-0.03em]", S.ink)}>{formatMetricValue(k, v)}</span>
              <span className="relative flex h-3 gap-0.5" aria-hidden>
                <span className="rounded-l-md bg-good" style={{ width: `${g}%` }} />
                <span className="bg-fair" style={{ width: `${n}%` }} />
                <span className="flex-1 rounded-r-md bg-poor" />
                {mark !== null ? <span className="absolute -top-[5px] h-[22px] w-1 -translate-x-1/2 rounded-sm bg-ink ring-2 ring-card" style={{ left: `${mark}%` }} /> : null}
              </span>
              <span className="flex justify-between text-[11px] text-text-faint"><span>Good ≤ {formatThreshold(k, "good")}</span><span>Poor &gt; {formatThreshold(k, "poor")}</span></span>
              <span className="text-[12px] leading-[1.5] text-body-text">{st === "missing" ? "This scan has no value for this metric." : TIPS[k][st]}</span>
              {st === "poor" || st === "needs_improvement" ? (
                <AskAgentButton
                  className="self-start"
                  testId={`ps-cwv-${k}-fix`}
                  issue={{
                    source: `page speed (${deviceName || "mobile"})`,
                    title: `${m.label} is ${STATUS_WORD[st].toLowerCase()} (${formatMetricValue(k, v)})`,
                    severity: STATUS_WORD[st],
                    area: "Core Web Vitals",
                    description: `${m.label} is ${formatMetricValue(k, v)} on the home page; good is ${formatThreshold(k, "good")} or less. ${TIPS[k][st]}`,
                  }}
                />
              ) : null}
            </div>
          )
        })}
      </div>
    </section>
  )
}

const TABLE_METRICS = [
  { key: "lcp", good: "2.5s or less", d: "How long until the biggest image or text block is visible." },
  { key: "tbt", good: "200ms or less", d: "How long scripts freeze the page so taps and clicks don’t respond." },
  { key: "cls", good: "0.1 or less", d: "How much the page jumps around while it loads." },
  { key: "fcp", good: "1.8s or less", d: "How long until anything at all appears on screen." },
  { key: "ttfb", good: "800ms or less", d: "How long your server takes to start sending the page." },
]
const PILL = {
  good: "bg-good-surface-strong text-good-ink-strong",
  needs_improvement: "bg-fair-surface text-fair-ink",
  poor: "bg-poor-surface text-poor-ink",
  missing: "bg-track text-text-faint",
}
const DOT = { good: "bg-good", needs_improvement: "bg-fair", poor: "bg-poor", missing: "bg-muted-pill" }

/** "Mobile vs desktop": the five headline metrics of both devices side by side. */
export function MobileVsDesktop({ data }) {
  return (
    <section aria-label="Speed metrics" className="overflow-hidden rounded-section border border-line bg-card" data-testid="ps-compare">
      <div className="flex flex-wrap items-baseline justify-between gap-2.5 border-b border-line px-[18px] py-3.5">
        <h2 className="m-0 text-[18px]">Mobile vs desktop</h2>
        <span className="text-[12px] text-text-faint">Lab test of your home page</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="bg-surface-subtle text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint">
              {["Metric", "Mobile", "Desktop", "Good is", "What it measures"].map((h) => <th key={h} scope="col" className="px-[18px] py-2.5">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {TABLE_METRICS.map((t) => (
              <tr key={t.key} className="border-t border-line-row" data-testid={`ps-cmp-${t.key}`}>
                <th scope="row" className="px-[18px] py-3 text-[13px] font-extrabold">{METRIC_BY_KEY[t.key].label}</th>
                {["mobile", "desktop"].map((dev) => {
                  const v = metricValue(data?.[dev], t.key)
                  const st = metricStatus(t.key, v)
                  return (
                    <td key={dev} className="px-[18px] py-3">
                      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-extrabold", PILL[st])}>
                        <span className={cn("size-2 rounded-full", DOT[st])} aria-hidden />
                        <span data-testid={`ps-cmp-${t.key}-${dev}`}>{formatMetricValue(t.key, v)}</span>
                      </span>
                    </td>
                  )
                })}
                <td className="px-[18px] py-3 text-[12px] text-text-soft">{t.good}</td>
                <td className="px-[18px] py-3 text-[12px] leading-[1.45] text-text-soft">{t.d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
