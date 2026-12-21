"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import apiService from "@/lib/apiService";
import { isNum } from "@/lib/seoMetrics";
import { mapRankedKeyword, mapSummary } from "../organic-keywords/mapRankedKeyword";
import { googleSearchUrl } from "../organic-keywords/constants";

/**
 * Quick Audit: the keywords the audited domain ranks for on Google page 1 (positions 1-10), from DataForSEO.
 * Kept small on purpose (owner, 2026-12-18: "small and minimal", "show only 10 and fetch only 10"): one stats line and the top 10
 * keywords (keyword, page, position, visits). The backend asks DataForSEO for 10 rows only. The full table with change/difficulty/intent lives on the Organic Keywords page.
 * Same row mapping as that page, so a position or visits figure means the same thing in both places.
 * The backend reads the domain from the saved audit and keeps the answer on it, so this is one paid call per audit at most.
 */

// Older audits saved up to 50 rows; only the top 10 are ever shown.
const SHOWN_ROWS = 10;

// One request per audit, even when React StrictMode mounts the component twice.
const inFlight = new Map();
function loadKeywords(auditId, auditKey, address) {
  if (!inFlight.has(auditId)) {
    const p = apiService.getHomepageAuditKeywords(auditId, auditKey, address).finally(() => {
      setTimeout(() => inFlight.delete(auditId), 0);
    });
    inFlight.set(auditId, p);
  }
  return inFlight.get(auditId);
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en");
const fmt = (n) => (isNum(n) ? (n >= 10000 ? compact.format(n) : whole.format(Math.round(n))) : "—");

function Position({ position }) {
  if (!isNum(position)) return <span className="text-slate-400">—</span>;
  const tone = position <= 3 ? "text-green-600 dark:text-green-400" : "text-slate-700 dark:text-slate-300";
  return <span className={`font-semibold tabular-nums ${tone}`}>#{position}</span>;
}

function Stat({ value, label }) {
  return (
    <span>
      <b className="font-semibold text-slate-900 dark:text-white">{value}</b> <span>{label}</span>
    </span>
  );
}

const shell = "rounded-xl border border-slate-200 dark:border-[#263244] bg-white dark:bg-[#111827]";

export default function KeywordsSection({ auditId, auditKey, businessContext }) {
  const [state, setState] = useState({ status: "loading", data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const address = businessContext?.formattedAddress || businessContext?.location || "";

  useEffect(() => {
    if (!auditId) return undefined;
    let alive = true;
    setState({ status: "loading", data: null, error: null });
    loadKeywords(auditId, auditKey, address)
      .then((res) => { if (alive) setState({ status: "ready", data: res?.data ?? null, error: null }); })
      .catch((err) => { if (alive) setState({ status: "error", data: null, error: err?.message || "Could not load keyword rankings." }); });
    return () => { alive = false; };
  }, [auditId, auditKey, address, attempt]);

  const view = useMemo(() => {
    const d = state.data;
    if (!d?.result) return null;
    const rows = (d.result.items ?? []).map((i) => mapRankedKeyword(i, { target: d.target }));
    return { rows, summary: mapSummary(d.result.metrics, { totalCount: d.result.totalCount }), market: d.market };
  }, [state.data]);

  if (!auditId) return null;

  const location = view?.market?.location_name;
  const rows = view ? view.rows.slice(0, SHOWN_ROWS) : [];
  const total = view && isNum(view.summary.total) ? view.summary.total : view?.rows.length;

  return (
    <section className="pt-8" data-testid="qa-keywords-section">
      <div className={`${shell} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <Search className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            Google page 1 keywords
            {location && <span className="text-sm font-normal text-slate-500 dark:text-slate-400">· {location}</span>}
          </h2>
          {state.status === "ready" && view && view.rows.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400" data-testid="qa-keywords-stats">
              <Stat value={fmt(total)} label="keywords" />
              <Stat value={fmt(view.summary.top3)} label="in top 3" />
              {isNum(view.summary.traffic) && <Stat value={`~${fmt(view.summary.traffic)}`} label="visits / mo" />}
            </div>
          )}
        </div>

        {state.status === "loading" && (
          <div className="mt-4 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-500" />
            Finding the keywords this site ranks for on page 1…
          </div>
        )}

        {state.status === "error" && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-red-600 dark:text-red-400">{state.error}</p>
            <button
              type="button"
              onClick={() => setAttempt((a) => a + 1)}
              className="inline-flex items-center gap-1.5 font-semibold text-red-600 dark:text-red-400 hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Try again
            </button>
          </div>
        )}

        {state.status === "ready" && view && view.rows.length === 0 && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            No page-1 keywords found{location ? ` in Google ${location}` : ""} yet. Fixing the issues above is the first step to getting there.
          </p>
        )}

        {state.status === "ready" && view && view.rows.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-100 dark:divide-[#1f2937]" aria-label="Page 1 keywords">
              <li className="flex items-center gap-4 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span className="flex-1">Keyword</span>
                <span className="w-12 text-right">Pos.</span>
                <span className="w-16 text-right">Visits</span>
              </li>
              {rows.map((row) => (
                <li key={row.id} className="flex items-center gap-4 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <a
                      href={googleSearchUrl(row.keyword)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-slate-900 dark:text-white hover:text-cyan-600 dark:hover:text-cyan-400"
                    >
                      {row.keyword}
                    </a>
                    {row.path && row.path !== "/" && <span className="ml-2 text-xs text-slate-400 truncate">{row.path}</span>}
                  </div>
                  <span className="w-12 text-right"><Position position={row.position} /></span>
                  <span className="w-16 text-right tabular-nums text-slate-600 dark:text-slate-300">{fmt(row.traffic)}</span>
                </li>
              ))}
            </ul>
        )}
      </div>
    </section>
  );
}
