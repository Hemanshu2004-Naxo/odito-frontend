import React, { useState, memo, useCallback, useId, useMemo } from 'react';
import { ChevronRight, Search, RefreshCw, X, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import TrackedKeywordDetails from './TrackedKeywordDetails';
import { bandOf, chipBand, deviceRanks, linePoints } from './rankingSummary';
import { useKeywordRankLive } from '@/hooks/useKeywordRankLive';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatDate(dateString) {
  if (!dateString) return '';
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });
}

const CHIP = {
  good: 'border-good-border-strong bg-good-surface-strong text-good-ink-strong',
  blue: 'border-blue-border bg-blue-surface text-blue-ink',
  fair: 'border-fair-border-strong bg-fair-surface text-fair-ink',
  poor: 'border-poor-border-strong bg-poor-surface text-poor-ink',
};

function getStatusFromRank(rank) {
  if (rank >= 1 && rank <= 10)  return { text: 'Page 1',  cls: 'bg-good-surface-strong text-good-ink-strong' };
  if (rank >= 11 && rank <= 20) return { text: 'Page 2',  cls: 'bg-fair-surface text-fair-ink' };
  return { text: 'Page 3+', cls: 'bg-poor-surface text-poor-ink' };
}

// ─── Sub-components ──────────────────────────────────────────────────────────

/** Rank badge: #N coloured by position range (reference: 42px min, 30px high, 8px radius, 15px / 800), or — for null */
function RankBadge({ rank, className, nullTitle }) {
  if (rank == null) return <span title={nullTitle} className="text-[12px] text-text-faint">—</span>;
  return (
    <span className={cn('inline-flex h-[30px] min-w-[42px] items-center justify-center rounded-lg border px-2 text-[15px] font-extrabold tabular-nums', CHIP[chipBand(rank)], className)}>
      #{rank}
    </span>
  );
}

/**
 * Delta badge shown in Prev Week / Prev Month columns.
 * Shows current rank alongside the directional change vs compareRank.
 * Lower rank number = better position, so compareRank > currentRank = improvement.
 */
function DeltaBadge({ currentRank, compareRank }) {
  if (compareRank == null) return <span className="text-[12px] text-text-faint">—</span>;
  if (currentRank == null) return <span className="text-[12px] text-text-faint">—</span>;

  const delta    = compareRank - currentRank;   // positive = improved
  const improved = delta > 0;
  const neutral  = delta === 0;

  return (
    <div className="flex flex-row items-center gap-1.5">
      <RankBadge rank={compareRank} className="h-[26px] min-w-9 text-[12px]" />
      {neutral ? (
        <span className="text-[11px] font-bold text-text-faint">→</span>
      ) : (
        <span className={cn('whitespace-nowrap text-[12px] font-extrabold', improved ? 'text-good-ink-strong' : 'text-poor-ink')}>
          {improved ? '▲' : '▼'}{Math.abs(delta)}
        </span>
      )}
    </div>
  );
}

/**
 * Position change between a previous and a current rank for ONE device.
 * Lower rank number = better position. Returns null when either side is
 * unknown — a missing/failed value never produces a change.
 */
export function getRankChange(currentRank, previousRank) {
  if (currentRank == null || previousRank == null) return null;
  return previousRank - currentRank; // positive = improved, negative = declined
}

/** Green ▲N / red ▼N / neutral dash. `change === null` (no history) is a dash too. */
function ChangeIndicator({ change }) {
  if (change == null || change === 0) {
    return <span data-testid="rank-change-neutral" aria-label="No position change" className="text-[12px] font-extrabold text-text-faint">–</span>;
  }
  const improved = change > 0;
  return (
    <span
      data-testid={improved ? 'rank-change-up' : 'rank-change-down'}
      aria-label={`${improved ? 'Improved' : 'Declined'} by ${Math.abs(change)} position${Math.abs(change) === 1 ? '' : 's'}`}
      className={cn('whitespace-nowrap text-[12px] font-extrabold', improved ? 'text-good-ink-strong' : 'text-poor-ink')}
    >
      {improved ? '▲' : '▼'}{Math.abs(change)}
    </span>
  );
}

/**
 * What a check that ran but found no ranking says, from the channel's stored scan (desktop_scan / mobile.scan):
 *   "Not in top N"                 every returned result was read
 *   "Not in top N (partial)"       the provider returned only part of the SERP (N = the deepest rank it returned)
 *   "Not in top N (X unreadable)"  X results had no readable website, so the site could be among them
 * N is what the response actually contained, never an assumed 100. Not a scan error; null is never a rank of 0.
 */
export function notRankedNote(scan, fallbackDepth = null) {
  const n = scan?.returned_results || fallbackDepth || null;
  const top = n ? `Not in top ${n}` : 'Not ranked';
  if (scan?.status === 'not_found_partial') return { text: `${top} (partial)`, title: `${top}: the data provider returned only part of the results, so the site may rank beyond them.` };
  if (scan?.status === 'not_found_uncertain') {
    const x = scan.unresolved_candidates ?? 0;
    return { text: `${top} (${x || 'some'} unreadable)`, title: `${top}: ${x || 'some'} result${x === 1 ? ' has' : 's have'} no readable website, so the site could be among them.` };
  }
  return { text: top, title: n ? `Checked: not found in the top ${n} results returned.` : 'Checked: not found in the results returned.' };
}

/**
 * A rank kept through a FAILED scan is the last known one, not a fresh observation. True when the stored scan says so (rank_stale, written
 * since 2026-11-30) or, for records from before that flag, when the last check failed while a rank is still stored.
 */
export function isStaleRank(scan, rank, scanFailed) {
  if (rank == null) return false;
  if (scan?.rank_stale === true) return true;
  if (scan?.rank_stale === false && scan?.status !== 'scan_error') return false;
  return !!scanFailed;
}

const shortDate = (d) => {
  const t = d ? new Date(d) : null;
  return t && !Number.isNaN(t.getTime()) ? t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : null;
};

/** "Last known #N · <date>" in grey: deliberately NOT a coloured rank badge, so it never reads as a current ranking. */
export function StaleRankBadge({ rank, lastSuccessAt, message, testId }) {
  const date = shortDate(lastSuccessAt);
  return (
    <span
      data-testid={testId}
      title={`Showing the last known rank${date ? ` from ${date}` : ''}: the latest check failed, so this is not a current ranking. ${message ?? ''}`.trim()}
      className="inline-flex h-[26px] items-center whitespace-nowrap rounded-lg border border-line bg-zebra px-2 text-[12px] font-bold tabular-nums text-text-faint"
    >
      Last known #{rank}{date ? ` · ${date}` : ''}
    </span>
  );
}

/**
 * "checked top N": the check reached fewer positions than the keyword is tracked for (a partial 40106 answer, or a shallower step-down
 * request after provider errors). N = depth_reached (deepest organic position returned). Null when the full depth was checked.
 */
export function checkedTopNote(scan) {
  const reached = scan?.depth_reached ?? scan?.deepest_organic_rank ?? null;
  const requested = scan?.scan_params?.configured_depth ?? scan?.requested_depth ?? null;
  if (!Number.isFinite(reached) || !Number.isFinite(requested) || reached >= requested) return null;
  return { text: `checked top ${reached}`, title: `Only the top ${reached} results could be checked (tracked depth ${requested}); a better or worse position beyond them is not known.` };
}

/**
 * A device whose ranking check is still running at the data provider (a Standard task; the answer is pushed to this page when it lands).
 * Shown as "Checking…", never as Scan Error. A pending mark older than PENDING_MAX_AGE_MS is ignored (the stored state shows instead),
 * so a lost task can never leave a row "Checking…" forever.
 */
export const PENDING_MAX_AGE_MS = 15 * 60_000;
export function isPendingScan(scan, now = Date.now()) {
  if (scan?.status !== 'pending') return false;
  const since = scan.pending_since ? new Date(scan.pending_since).getTime() : NaN;
  return Number.isFinite(since) && now - since < PENDING_MAX_AGE_MS;
}

function CheckingBadge({ testId, device }) {
  return (
    <span data-testid={testId} title={`Checking the Google ${device} ranking. The result appears here as soon as it arrives.`} className="inline-flex items-center gap-[5px] text-[12px] text-indigo">
      <RefreshCw className="size-3 animate-spin" aria-hidden />
      Checking…
    </span>
  );
}

/** Matched only by the project's brand name on a masked result (no verified domain): shown as approximate. */
export const isLowConfidence = (rankingUrls) => Array.isArray(rankingUrls) && rankingUrls.some((u) => u?.match_confidence === 'low');

/**
 * Mobile organic ranking cell. Four data states that must never be confused:
 *   not_collected — mobile was never checked (old keyword / feature off)
 *   scan_error    — the last mobile check failed (rank unknown)
 *   ranked        — found at #N (+ change vs the previous mobile scan)
 *   not_ranked    — checked successfully, not found; "Not in top N" is only
 *                   stated when the scan recorded how deep it actually looked
 * Reads ONLY keyword.mobile — never falls back to desktop values.
 */
export function getMobileState(mobile) {
  if (!mobile) return 'not_collected';
  if (mobile.last_scan_status === 'error') return 'scan_error';
  if (mobile.last_scan_status === 'ok') return mobile.current_rank != null ? 'ranked' : 'not_ranked';
  return 'not_collected';
}

function MobileRankCell({ mobile, isScanning }) {
  if (isScanning) {
    return (
      <span title="Checking your Google mobile ranking…" className="inline-flex items-center gap-[5px] text-[12px] text-indigo">
        <RefreshCw className="size-3 animate-spin" aria-hidden />
        Scanning…
      </span>
    );
  }

  if (isPendingScan(mobile?.scan)) return <CheckingBadge testId="mobile-checking" device="mobile" />;

  const state = getMobileState(mobile);

  if (state === 'not_collected') {
    return (
      <span
        data-testid="mobile-not-collected"
        title="Mobile ranking hasn't been checked yet for this keyword. Rescan to collect it."
        className="text-[11px] italic text-text-faint"
      >
        Not checked
      </span>
    );
  }

  if (state === 'scan_error') {
    const message = mobile.last_scan_error || 'The last mobile ranking check failed — this is not a confirmed rank. Try rescanning.';
    if (isStaleRank(mobile.scan, mobile.current_rank, true)) {
      // Keep the last known good rank visible, in grey with its date, never as a current rank badge.
      return (
        <StaleRankBadge testId="mobile-scan-error" rank={mobile.current_rank} lastSuccessAt={mobile.scan?.last_successful_scan_at} message={message} />
      );
    }
    return (
      <span
        data-testid="mobile-scan-error"
        title={message}
        className="inline-block rounded-md border border-fair-border bg-fair-surface px-2 py-[3px] text-[11px] font-bold text-fair-ink"
      >
        Scan Error
      </span>
    );
  }

  if (state === 'not_ranked') {
    const note = notRankedNote(mobile.scan, mobile.tracked_depth);
    return (
      <div data-testid="mobile-not-ranked" title={note.title} className="flex flex-col gap-px">
        <span className="text-[12px] text-text-faint">—</span>
        {note.text !== 'Not ranked' ? <span data-testid="mobile-not-ranked-note" className="whitespace-nowrap text-[10px] text-text-faint">{note.text}</span> : null}
      </div>
    );
  }

  // ranked
  const checked = checkedTopNote(mobile.scan);
  const change = getRankChange(mobile.current_rank, mobile.prev_scan_rank ?? null);
  const history = [
    mobile.prev_scan_rank != null ? `Last scan #${mobile.prev_scan_rank}` : null,
    mobile.prev_week_rank != null ? `Prev week #${mobile.prev_week_rank}` : null,
    mobile.prev_month_rank != null ? `Prev month #${mobile.prev_month_rank}` : null,
  ].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-col gap-px">
      <div data-testid="mobile-ranked" title={history || 'No earlier mobile scan to compare with'} className="flex items-center gap-1.5">
        {isLowConfidence(mobile.ranking_urls) ? <span data-testid="mobile-low-confidence" title="Matched by brand name only (the result's website could not be read)" className="text-[12px] text-text-faint">≈</span> : null}
        <RankBadge rank={mobile.current_rank} />
        <ChangeIndicator change={change} />
      </div>
      {checked ? <span data-testid="mobile-checked-top" title={checked.title} className="whitespace-nowrap text-[10px] text-text-faint">{checked.text}</span> : null}
    </div>
  );
}

/** Google Maps rank: "#N" in green (reference), – when the keyword has no map-pack position */
function MapsRankBadge({ mapsRank }) {
  if (mapsRank == null) return <span className="text-[13px] font-bold text-muted-pill">–</span>;
  return (
    <span title="Google Maps Position" className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-bold text-good-ink-strong">
      <MapPin className="size-3.5" aria-hidden />#{mapsRank}
    </span>
  );
}

const ICON_BTN = 'relative grid size-[30px] place-items-center rounded-lg border border-line bg-card text-[13px] leading-none transition-colors hover:bg-nav-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 disabled:cursor-not-allowed disabled:opacity-60';

/** Per-keyword re-scan button with spinner while in-flight */
function RescanButton({ keyword, isRescanning, onRescan }) {
  return (
    <button
      type="button"
      className={cn(ICON_BTN, 'tap-target text-indigo')}
      onClick={() => onRescan(keyword)}
      disabled={isRescanning}
      title={isRescanning ? 'Rescanning…' : 'Re-scan this keyword'}
    >
      {isRescanning ? <RefreshCw className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}
      <span className="sr-only">{isRescanning ? 'Rescanning' : 'Re-scan'} {keyword}</span>
    </button>
  );
}

/** Per-keyword delete button — opens the confirmation dialog, doesn't delete directly */
function DeleteButton({ isDeleting, onRequestDelete }) {
  return (
    <button
      type="button"
      className={cn(ICON_BTN, 'tap-target text-poor-ink')}
      onClick={onRequestDelete}
      disabled={isDeleting}
      title={isDeleting ? 'Removing…' : 'Stop tracking this keyword'}
    >
      {isDeleting ? <RefreshCw className="size-3.5 animate-spin" aria-hidden /> : <X className="size-3.5" aria-hidden />}
      <span className="sr-only">{isDeleting ? 'Removing' : 'Stop tracking'} keyword</span>
    </button>
  );
}

/** 12 weeks in the reference; here the points the list holds — last month, last week, now (desktop solid, mobile dashed). */
function TrendSpark({ keyword }) {
  const d = deviceRanks(keyword, 'desktop');
  const m = deviceRanks(keyword, 'mobile');
  const dv = [d.lastMonth, d.lastWeek, d.now];
  const mv = [m.lastMonth, m.lastWeek, m.now];
  const known = [...dv, ...mv].filter((v) => v != null);
  if (dv.filter((v) => v != null).length < 2 && mv.filter((v) => v != null).length < 2) {
    return <span className="text-[12px] text-text-faint" title="Not enough earlier checks to draw a trend">–</span>;
  }
  const hi = Math.max(10, ...known);
  return (
    <svg width="90" height="28" viewBox="0 0 90 28" role="img" aria-label="Position trend: last month, last week, now" data-testid="kw-spark">
      <title>Last month → last week → now (desktop solid, mobile dashed)</title>
      <polyline points={linePoints(dv, 90, 28, 1, hi, 3)} fill="none" stroke="var(--blue)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={linePoints(mv, 90, 28, 1, hi, 3)} fill="none" stroke="var(--good)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray="3 2" />
    </svg>
  );
}

// ─── Grid layout ─────────────────────────────────────────────────────────────
// #(36) | Keyword(1fr) | Desktop(80) | Mobile(96) | Last Scan(80) | Best(76) | Prev Wk(90) | Prev Mo(90) | Benchmark(80) | Maps(76) | Status(80) | Actions(60)
// Column template lives in styles/keywords.css (.kw-grid) so container queries can
// re-flow it into stacked cards on narrow screens.

/**
 * One table row, memoized — an add/delete/rescan on ONE keyword should not
 * re-render every other row. Props are kept to primitives + stable callback
 * references (KeywordDashboard/UserAddedKeywords pass useCallback-wrapped
 * handlers) so the memo comparison is actually effective, not defeated by a
 * fresh function/array identity on every parent render.
 */
const KeywordRow = memo(function KeywordRow({ projectId, keyword, isLast, isRescanning, isDeleting, onRescan, onRequestDelete }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const detailsId = useId();

  // Support both canonical doc fields (current_rank) and legacy archive
  // docs that never had a current_rank field at all. Fall back to
  // best_rank/rank only when current_rank is genuinely ABSENT (legacy
  // doc) — not when it's explicitly null (keyword fell out of the
  // top 100 on the latest scan). `??` alone can't tell those apart
  // since both are nullish; a present-but-null current_rank must stay
  // null so the UI shows "not ranked" instead of a stale historical rank.
  const currentRank   = 'current_rank' in keyword
    ? keyword.current_rank
    : (keyword.best_rank ?? keyword.rank ?? null);
  const bestRank      = keyword.best_rank      ?? keyword.rank      ?? null;
  const lastScanRank  = keyword.last_scan_rank  ?? keyword.prev_scan_rank ?? null;
  const prevWeekRank  = keyword.prev_week_rank  ?? null;
  const prevMonthRank = keyword.prev_month_rank ?? null;
  const benchmarkRank = keyword.benchmark_rank  ?? null;
  const mapsRank      = keyword.maps_rank       ?? null;

  // Set by buildKeywordUpdate (rankingHistoryService.js) when the last scan's
  // organic SERP request/parse itself failed (DataForSEO API/task error,
  // timeout, etc.) — distinct from a scan that succeeded and genuinely found
  // no match. A present-but-null currentRank must NOT be labeled "Not ranked"
  // in this case: we don't actually know, the check itself failed.
  // last_scan_error is already sanitized server-side (see
  // sanitizeScanErrorForStorage in rankingHistoryService.js) — never the raw
  // vendor message — so it's safe to show directly here.
  const scanFailed = keyword.last_scan_status === 'error';
  const scanErrorMessage = keyword.last_scan_error || 'The last ranking check failed — this is not a confirmed rank. Try rescanning.';

  // 'pending' only ever exists transiently in the frontend's own optimistic
  // cache (see useAddKeyword in useKeywordQueries.js) right after adding a
  // keyword — the database never stores this value, only 'ok'/'error'. It
  // means the initial DataForSEO scan for this brand-new keyword is still
  // in flight; must render distinctly from both "Not ranked" (a completed
  // scan found nothing) and "Scan Error" (a completed scan failed).
  const isScanning = keyword.last_scan_status === 'pending';

  // A rank kept through a failed scan is shown as "Last known #N · <date>" in grey, and the status says Scan Error, not "Page 1".
  const desktopPending = !isScanning && isPendingScan(keyword.desktop_scan);
  const mobilePending = !isScanning && isPendingScan(keyword.mobile?.scan);
  const desktopStale = isStaleRank(keyword.desktop_scan, currentRank, scanFailed);
  const desktopChecked = checkedTopNote(keyword.desktop_scan);
  const status      = currentRank != null && !desktopStale ? getStatusFromRank(currentRank) : null;
  const rankingUrls = keyword.ranking_urls || [];
  // The optimistic placeholder (still scanning) has no database id yet, so there is nothing to look up: no expand until the real row arrives.
  const canExpand   = !!keyword._id && !isScanning;

  const notRanked = notRankedNote(keyword.desktop_scan);
  return (
    <div className={cn('border-line-row', !isLast && 'border-b', isExpanded && 'bg-row-hover')}>
      {/* Main row */}
      <div className={cn('kw-grid kw-grid--row transition-opacity', (isRescanning || isDeleting) && 'opacity-60')}>
        {/* Keyword */}
        <div className="kw-c-name">
          {canExpand ? (
            <button
              type="button"
              className="kw-name-toggle"
              onClick={() => setIsExpanded(e => !e)}
              aria-expanded={isExpanded}
              aria-controls={isExpanded ? detailsId : undefined}
              title={isExpanded ? 'Hide keyword details' : 'Show keyword details'}
              data-testid="kw-toggle"
            >
              <ChevronRight className="kw-name-chevron" aria-hidden style={{ transform: isExpanded ? 'rotate(90deg)' : 'none' }} />
              <span className="text-[14px] font-extrabold text-foreground">{keyword.keyword}</span>
            </button>
          ) : (
            <div className="text-[14px] font-extrabold text-foreground">{keyword.keyword}</div>
          )}
          {keyword.scan_count != null ? (
            <div className="mt-px text-[11px] text-text-faint">
              {keyword.scan_count} scan{keyword.scan_count !== 1 ? 's' : ''}
              {rankingUrls.length > 0 && ` · ${rankingUrls.length} URL${rankingUrls.length !== 1 ? 's' : ''}`}
            </div>
          ) : rankingUrls.length > 0 ? (
            <div className="mt-0.5 text-[11px] text-text-faint">
              {rankingUrls.length} ranking URL{rankingUrls.length > 1 ? 's' : ''}
            </div>
          ) : null}
        </div>

        {/* Desktop rank (the long-standing top-level rank fields) */}
        <div className="kw-c-m" data-label="Desktop">
          {isScanning ? (
            <span title="Checking your Google ranking…" className="inline-flex items-center gap-[5px] text-[12px] text-indigo">
              <RefreshCw className="size-3 animate-spin" aria-hidden />
              Scanning…
            </span>
          ) : desktopPending ? (
            <CheckingBadge testId="desktop-checking" device="desktop" />
          ) : desktopStale ? (
            <StaleRankBadge testId="desktop-stale-rank" rank={currentRank} lastSuccessAt={keyword.desktop_scan?.last_successful_scan_at} message={scanErrorMessage} />
          ) : (
            <div className="flex flex-col gap-px">
              <span className="inline-flex items-center gap-1">
                {currentRank != null && isLowConfidence(rankingUrls) ? <span data-testid="desktop-low-confidence" title="Matched by brand name only (the result's website could not be read)" className="text-[12px] text-text-faint">≈</span> : null}
                <RankBadge
                  rank={currentRank}
                  nullTitle={scanFailed ? scanErrorMessage : notRanked.title}
                />
              </span>
              {currentRank == null && !scanFailed && notRanked.text !== 'Not ranked' ? (
                <span data-testid="desktop-not-ranked-note" className="whitespace-nowrap text-[10px] text-text-faint">{notRanked.text}</span>
              ) : null}
              {currentRank != null && desktopChecked ? (
                <span data-testid="desktop-checked-top" title={desktopChecked.title} className="whitespace-nowrap text-[10px] text-text-faint">{desktopChecked.text}</span>
              ) : null}
            </div>
          )}
        </div>

        {/* Mobile rank — independent of desktop; reads keyword.mobile only */}
        <div className="kw-c-m" data-label="Mobile">
          <MobileRankCell mobile={keyword.mobile} isScanning={isScanning} />
        </div>

        {/* Maps Rank */}
        <div className="kw-c-m" data-label="Maps"><MapsRankBadge mapsRank={mapsRank} /></div>

        {/* Trend: the points the list holds */}
        <div className="kw-c-m" data-label="Trend"><TrendSpark keyword={keyword} /></div>

        {/* Last Scan Rank */}
        <div className="kw-c-m" data-label="Last Scan"><DeltaBadge currentRank={currentRank} compareRank={lastScanRank} /></div>

        {/* Prev Week */}
        <div className="kw-c-m" data-label="Prev Week"><DeltaBadge currentRank={currentRank} compareRank={prevWeekRank} /></div>

        {/* Prev Month */}
        <div className="kw-c-m" data-label="Prev Month"><DeltaBadge currentRank={currentRank} compareRank={prevMonthRank} /></div>

        {/* Best Rank (all-time) */}
        <div className="kw-c-m" data-label="Best">
          {bestRank != null ? (
            <span className="text-[13px] font-bold tabular-nums">#{bestRank}</span>
          ) : (
            <span className="text-[12px] text-text-faint">—</span>
          )}
        </div>

        {/* Benchmark */}
        <div className="kw-c-m" data-label="Benchmark">
          {benchmarkRank != null ? (
            <span title="Rank when this keyword was first tracked" className="inline-flex h-[26px] min-w-9 items-center justify-center rounded-lg border border-line bg-zebra px-2 text-[12px] font-bold text-text-soft">
              #{benchmarkRank}
            </span>
          ) : (
            <span className="text-[12px] text-text-faint" title="Keyword was unranked when first tracked">—</span>
          )}
        </div>

        {/* Status */}
        <div className="kw-c-m" data-label="Status">
          {isScanning ? (
            <span title="Checking your Google ranking…" className="inline-block rounded-full bg-indigo-surface px-2 py-[3px] text-[11px] font-bold text-indigo">
              Scanning…
            </span>
          ) : desktopPending ? (
            <span data-testid="status-checking" title="The desktop ranking check is still running; the result appears here when it arrives." className="inline-block rounded-full bg-indigo-surface px-2 py-[3px] text-[11px] font-bold text-indigo">
              Checking…
            </span>
          ) : status ? (
            <span className={cn('inline-block rounded-full px-2 py-[3px] text-[11px] font-extrabold', status.cls)}>
              {status.text}
            </span>
          ) : scanFailed ? (
            <span title={scanErrorMessage} className="inline-block rounded-full bg-fair-surface px-2 py-[3px] text-[11px] font-extrabold text-fair-ink">
              Scan Error
            </span>
          ) : (
            <span data-testid="desktop-status-not-ranked" className="text-[11px] text-text-faint" title={notRanked.title}>
              {keyword.desktop_scan?.status === 'not_found_partial' ? 'Not ranked (partial)' : keyword.desktop_scan?.status === 'not_found_uncertain' ? 'Not ranked (uncertain)' : 'Not ranked'}
            </span>
          )}
          {(scanFailed || getMobileState(keyword.mobile) === 'scan_error') && onRescan && !isScanning && !desktopPending && !mobilePending ? (
            <button
              type="button"
              onClick={() => onRescan(keyword.keyword)}
              disabled={isRescanning}
              className="mt-1 inline-flex h-7 items-center gap-1 rounded-lg border border-fair-border bg-card px-2 text-[11px] font-extrabold text-fair-ink hover:bg-fair-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 disabled:cursor-not-allowed disabled:opacity-60"
              title={scanFailed ? 'The last ranking check failed. Check this keyword again.' : 'The last mobile check failed. Check this keyword again.'}
              data-testid="kw-retry"
            >
              <RefreshCw className={cn('size-3', isRescanning && 'animate-spin')} aria-hidden />
              {isRescanning ? 'Retrying…' : 'Retry'}
            </button>
          ) : null}
        </div>

        {/* Actions: rescan + delete. While isScanning, this row is still the optimistic placeholder from useAddKeyword —
            the real record may not exist server-side yet, so rescan/delete are disabled rather than risking a
            "not tracked" error on a request that's already in flight. */}
        <div className="kw-c-actions">
          <div className="kw-actions-row">
            {onRescan && (
              <RescanButton
                keyword={keyword.keyword}
                isRescanning={isRescanning || isScanning}
                onRescan={onRescan}
              />
            )}
            {onRequestDelete && (
              <DeleteButton
                isDeleting={isDeleting || isScanning}
                onRequestDelete={() => onRequestDelete(keyword.keyword)}
              />
            )}
          </div>
        </div>
      </div>

      {/* Expanded section: fetched only while open (see TrackedKeywordDetails) */}
      {isExpanded && canExpand && (
        <div className="kw-expand border-t border-line-row">
          <TrackedKeywordDetails id={detailsId} projectId={projectId} keywordId={String(keyword._id)} keyword={keyword.keyword} />
        </div>
      )}
    </div>
  );
});

// ─── Main component ───────────────────────────────────────────────────────────

const KEY = [['#1–3', 'good'], ['#4–10', 'blue'], ['#11–20', 'fair'], ['#21+', 'poor']];

function UserAddedKeywords({ projectId, data, loading, error, onRefresh, onRescan, onDelete, rescanningKeywords = new Set(), deletingKeyword = null, device = 'desktop', band = null, query = '', onQuery }) {
  // Ranking checks that finish in the background (Standard tasks) are pushed over the project's socket; while any device is still
  // "Checking…" the list is also refetched periodically, in case an event was missed.
  const hasPending = (data?.keywords ?? []).some((k) => isPendingScan(k?.desktop_scan) || isPendingScan(k?.mobile?.scan));
  useKeywordRankLive(projectId, { hasPending });
  const [pendingDeleteKeyword, setPendingDeleteKeyword] = useState(null);
  // Used on its own (no dashboard around it) the search box keeps its own text.
  const [ownQuery, setOwnQuery] = useState('');
  const q = (onQuery ? query : ownQuery).trim().toLowerCase();
  const setQ = onQuery || setOwnQuery;

  // Stable references so KeywordRow's memo comparison actually holds across
  // parent re-renders (an inline arrow function passed as a prop would
  // defeat memoization every time, since it's a new identity each render).
  const handleRequestDelete = useCallback((keyword) => {
    setPendingDeleteKeyword(keyword);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (pendingDeleteKeyword && onDelete) {
      onDelete(pendingDeleteKeyword);
    }
    setPendingDeleteKeyword(null);
  }, [pendingDeleteKeyword, onDelete]);

  const allKeywords = data?.keywords;
  const visible = useMemo(() => {
    if (!Array.isArray(allKeywords)) return [];
    return allKeywords
      .filter((k) => (band ? bandOf(deviceRanks(k, device).now) === band : true))
      .filter((k) => (q ? String(k.keyword).toLowerCase().includes(q) : true))
      // Best position first on the chosen device; a keyword with no position on it goes last.
      .map((k, i) => ({ k, i, r: deviceRanks(k, device).now }))
      .sort((a, b) => (a.r ?? Infinity) - (b.r ?? Infinity) || a.i - b.i)
      .map((x) => x.k);
  }, [allKeywords, band, q, device]);

  const stateBox = (children, tone) => (
    <div className={cn('rounded-section border border-line bg-card px-4 py-14 text-center text-[14px]', tone === 'bad' ? 'text-poor-ink' : 'text-text-soft')}>{children}</div>
  );

  if (loading) return stateBox('Loading tracked keywords...');

  if (error) {
    return stateBox(
      <>
        <div className="mb-2.5 font-bold">⚠️ Error loading keywords</div>
        <div className="mb-5 text-[12px] opacity-70">{error}</div>
        <button
          type="button"
          onClick={onRefresh}
          className="h-9 rounded-[10px] border border-line bg-card px-3.5 text-[13px] font-bold text-ink hover:bg-nav-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
        >
          Try Again
        </button>
      </>, 'bad',
    );
  }

  if (!data || !data.keywords || !Array.isArray(data.keywords) || data.keywords.length === 0) {
    return stateBox('No tracked keywords yet');
  }

  const { domain, location, keywords, created_at, last_scanned_at, scan_count } = data;
  const title = band ? `${band === 'b1' ? 'Top 3' : band === 'b2' ? '4–10' : band === 'b3' ? '11–20' : band === 'b4' ? '21–50' : '51–100'} keywords` : 'All tracked keywords';

  return (
    <div>
      {/* Keywords table */}
      <section aria-label="Tracked keywords" className="overflow-hidden rounded-section border border-line bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-[18px] py-3.5">
          <span className="flex flex-col gap-0.5">
            <h2 className="m-0 text-[18px]">{title} · {visible.length}</h2>
            <span className="text-[12px] text-text-faint">Click a row for history, the Google results page and who ranks above you</span>
          </span>
          <label className="flex h-10 w-[280px] max-w-full items-center gap-2 rounded-[12px] border border-line bg-surface-subtle px-3 text-text-faint focus-within:border-indigo focus-within:ring-[3px] focus-within:ring-indigo/20">
            <Search className="size-[15px] flex-none" aria-hidden />
            <span className="sr-only">Search keywords</span>
            <input
              type="search"
              value={onQuery ? query : ownQuery}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search tracked keywords"
              className="h-full min-w-0 flex-1 border-0 bg-transparent text-[13px] text-foreground outline-none placeholder:text-text-faint"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3.5 border-b border-line-row px-[18px] py-2.5 text-[12px] text-text-soft">
          <strong className="text-foreground">Position colours:</strong>
          {KEY.map(([label, tone]) => (
            <span key={label} className="inline-flex items-center gap-[5px]"><span className={cn('h-4 w-[22px] rounded-[5px] border', CHIP[tone])} aria-hidden />{label}</span>
          ))}
        </div>

        {/* Table header + rows scroll together (safety net) inside the card;
            below ~980px of content width the rows re-flow into stacked cards
            instead (see styles/keywords.css), so nothing is ever clipped. */}
        <div className="kw-table-scroll">
        <div className="kw-table">
        <div className="kw-grid kw-grid--head border-b border-line bg-surface-subtle text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint">
          <div>Keyword</div>
          <div>Desktop</div>
          <div>Mobile</div>
          <div>Maps</div>
          <div>Trend</div>
          <div>Last Scan</div>
          <div>Prev Week</div>
          <div>Prev Month</div>
          <div>Best</div>
          <div>Benchmark</div>
          <div>Status</div>
          <div></div>
        </div>

        {/* Table rows — each memoized, keyed by keyword so add/delete only
            mounts/unmounts the changed row instead of re-rendering all */}
        {visible.map((keyword, index) => (
          <KeywordRow
            key={keyword._id || keyword.keyword}
            projectId={projectId}
            keyword={keyword}
            isLast={index === visible.length - 1}
            isRescanning={rescanningKeywords.has(keyword.keyword)}
            isDeleting={deletingKeyword === keyword.keyword}
            onRescan={onRescan}
            onRequestDelete={onDelete ? handleRequestDelete : undefined}
          />
        ))}
        {visible.length === 0 ? <div className="p-7 text-center text-[14px] text-text-soft" data-testid="kw-no-match">No tracked keywords match. Try another band or search.</div> : null}
        </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-line px-[18px] py-3 text-[12px] text-text-faint">
          <span>Showing {visible.length} of {keywords.length} tracked keywords</span>
          <span data-testid="kw-footer-info">
            {[domain, location, scan_count != null ? `${scan_count} scans` : null, `Last scan ${formatDate(last_scanned_at || created_at)}`].filter(Boolean).join(' · ')}
          </span>
        </div>
      </section>

      {/* Delete confirmation */}
      <AlertDialog open={!!pendingDeleteKeyword} onOpenChange={(open) => { if (!open) setPendingDeleteKeyword(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Stop tracking this keyword?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDeleteKeyword && (
                <>You're about to remove <strong>"{pendingDeleteKeyword}"</strong> from active tracking. Its ranking history will be kept — if you track it again later, its past history will still be there.</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmDelete}>
              Remove Keyword
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default UserAddedKeywords;
