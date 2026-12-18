"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { askAgentHref } from "@/components/dashboard/agent/AskAgent";

function Toast({ message, type = 'success', onClose }) {
  useEffect(() => {
    const id = setTimeout(onClose, 3500);
    return () => clearTimeout(id);
  }, [onClose]);
  const bg     = type === 'success' ? 'rgba(0,245,160,0.12)'  : 'rgba(255,56,96,0.12)';
  const border = type === 'success' ? 'rgba(0,245,160,0.28)'  : 'rgba(255,56,96,0.28)';
  const color  = type === 'success' ? '#00f5a0'               : '#ff3860';
  return (
    <div style={{
      position: 'fixed', bottom: 28, right: 28, zIndex: 9999,
      background: bg, border: `1px solid ${border}`, color,
      borderRadius: 10, padding: '11px 18px', fontSize: 13, fontWeight: 600,
      display: 'flex', alignItems: 'center', gap: 8,
      backdropFilter: 'blur(8px)', boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
    }}>
      <span>{type === 'success' ? '✓' : '✕'}</span>
      {message}
    </div>
  );
}
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useProject } from "@/contexts/ProjectContext";
import apiService from "@/lib/apiService";
import { queryKeys } from "@/lib/query/keys";
import { useOptimisticMutation } from "@/lib/optimistic/optimistic";
import { taskImplementedOptimistic, savedTask } from "@/lib/optimistic/taskImplemented";
import { Skeleton } from "@/components/ui/skeleton";
import { IssueRecommendationPanel } from "@/components/recommendations";
import DIYRenderer from "@/components/diy/DIYRenderer";
import CurrentStateRenderer from "@/components/issue-context/CurrentStateRenderer";
import { useIssueContext } from "@/hooks/useIssueContext";
import { useActiveTaskUrls } from "@/hooks/useDashboardQueries";
import { useCreateIssueTask } from "@/hooks/useCreateIssueTask";
import { useScrollIntoViewWhenStacked } from "@/hooks/useScrollIntoViewWhenStacked";

export default function TechCheckDetailView({ check, onBack, onOpenUrl }) {
  const { activeProject } = useProject();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState("ai");

  const [selUrl, setSelUrl] = useState(null);

  const fixPanelRef = useRef(null);

  useScrollIntoViewWhenStacked(fixPanelRef, selUrl);

  const [toast, setToast] = useState(null);

  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState(null);

  const [checkDetail, setCheckDetail] = useState(null);

  const [affectedPages, setAffectedPages] = useState([]);

  // Inject custom styles

  useEffect(() => {
    const style = document.createElement("style");

    style.textContent = `

      @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@300;400;500;600&display=swap');

      

      @keyframes fixFadeUp {

        from { opacity: 0; transform: translateY(6px); }

        to { opacity: 1; transform: translateY(0); }

      }

      

      @keyframes fixBlink {

        0%, 100% { opacity: 1; }

        50% { opacity: 0; }

      }

      

      @keyframes fixSlideUp {

        from { opacity: 0; transform: translateY(14px); }

        to { opacity: 1; transform: translateY(0); }

      }

    `;

    document.head.appendChild(style);

    return () => {
      if (style && style.parentNode) {
        document.head.removeChild(style);
      }
    };
  }, []);

  // Fetch detailed data for this check

  useEffect(() => {
    if (!activeProject || !check?.id) return;

    const fetchCheckDetail = async () => {
      try {
        setLoading(true);

        setError(null);

        const response = await apiService.getTechnicalCheckDetail(
          activeProject._id,
          check.id,
        );

        if (response.success) {
          setCheckDetail(response.data.check);

          setAffectedPages(response.data.pages || []);

          console.log(`📊 Loaded ${check.name} detail:`, {
            affectedPages: response.data.pages?.length || 0,

            status: response.data.check?.status,
          });
        } else {
          setError(response?.message || "Failed to load check details");
        }
      } catch (err) {
        console.error("Error fetching check detail:", err);

        setError("Failed to load check details");
      } finally {
        setLoading(false);
      }
    };

    fetchCheckDetail();
  }, [activeProject, check?.id, check?.name]);

  // Use API data or fallback to check prop for backward compatibility
  const currentCheck = checkDetail || check;

  const pages = affectedPages;

  // ── Recommendation engine wiring ──────────────────────────────────────────

  // Fetch live issue context for the selected URL so the recommendation gets
  // actual detected values rather than just static metadata.
  const { data: issueContextData } = useIssueContext(activeProject?._id, check.id, selUrl);

  // API-backed task/fix tracking
  const { data: activeTaskUrlsResponse } = useActiveTaskUrls(activeProject?._id, check.id);
  const taskMap = activeTaskUrlsResponse?.data?.taskMap || {};
  const fixedUrlsSet = useMemo(() => new Set(activeTaskUrlsResponse?.data?.fixedUrls || []), [activeTaskUrlsResponse]);
  const fixedCount = activeTaskUrlsResponse?.data?.fixedCount || 0;

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  // Optimistic: the page's badge flips to Implemented at once; a failure puts it back with a Retry toast (lib/optimistic/taskImplemented.js).
  const fixMutation = useOptimisticMutation({
    optimistic: taskImplementedOptimistic(activeProject?._id, check.id),
    mutationFn: async (url) => {
      const existingTask = savedTask(taskMap[url]);
      if (existingTask) {
        return apiService.updateTaskStatus(existingTask._id, 'implemented');
      } else {
        return apiService.createTask({
          projectId: activeProject._id,
          issueKey: check.id,
          issueName: check.name,
          issueCategory: check.category || 'Technical',
          pageUrl: url,
          status: 'implemented',
          origin: recommendation ? 'ai_fix' : 'manual',
          // Bug fix: recommendationService._formatOutput() names this
          // field `id`, never `_id` (confirmed by reading that function
          // directly) — recommendation._id was always undefined here, so
          // this task's recommendationId was silently null even when a
          // real recommendation had just been generated. Same bug fixed
          // in IssueDetailView.jsx's own createTaskMutation.
          recommendationId: recommendation?.id || null,
        });
      }
    },
    onMutate: () => setSelUrl(null),
    onSuccess: () => {
      showToast('Task marked as implemented — pending verification');
    },
  });

  // Single mutation shared across all tabs — state persists when switching tabs.
  const recommendationMutation = useMutation({
    mutationFn: async () => {
      const c = checkDetail || check;
      const response = await apiService.request('/recommendations/generate', {
        method: 'POST',
        body: JSON.stringify({
          projectId: activeProject?._id,
          issueId: check.id,
          issueSource: 'technical_check',
          pageUrl: selUrl || undefined,
          ruleMetadata: {
            title: c.name,
            description: c.message || c.detail || c.description,
            category: c.category || 'Technical',
            severity: c.severity || (c.status === 'Critical' ? 'high' : 'medium'),
            difficulty: c.difficulty,
          },
          // Pass resolved context so Claude generates from actual detected values,
          // not just check metadata. Only sent when a URL is selected and loaded.
          issueContext: issueContextData ? {
            currentState: issueContextData.currentState,
            expectedState: issueContextData.expectedState,
            pageContext: issueContextData.pageContext,
          } : undefined,
        }),
      });
      if (!response.success) throw new Error(response.message || 'Generation failed');
      return response;
    },
    retry: 1,
  });

  const {
    data: mutData,
    isIdle,
    isPending,
    isSuccess,
    isError,
    error: mutError,
  } = recommendationMutation;
  const recommendation = mutData?.data;
  const meta = mutData?.meta;

  // "Create Task" (AI recommendation panel) — the shared hook every screen uses
  // (see hooks/useCreateIssueTask.js): duplicate guard, POST /tasks, list
  // refresh, toast feedback.
  const { createTask, isCreating: isCreatingTask } = useCreateIssueTask({
    projectId: activeProject?._id,
    issueKey: check.id,
    issueName: check.name,
    issueCategory: check.category || 'Technical',
    recommendationId: recommendation?.id,
    onFeedback: ({ message, type }) => showToast(message, type),
  });
  const onCreateTask = useCallback(() => createTask(selUrl), [createTask, selUrl]);

  const openUrls = pages.filter((p) => !fixedUrlsSet.has(p.url));

  const totalPages = fixedCount + openUrls.length;

  const progress = totalPages > 0 ? (fixedCount / totalPages) * 100 : 100;


  const markFixed = useCallback(() => {
    if (selUrl && !fixMutation.isPending) {
      fixMutation.mutate(selUrl);
    }
  }, [selUrl, fixMutation]);

  // ── Current State sub-component ───────────────────────────────────────────
  // Isolated so the useIssueContext hook always runs at component level
  // regardless of which tab is active or whether a URL is selected.
  function IssueCurrentStateSection({ projectId, issueId, pageUrl }) {
    const { data: ctx, isLoading, error: ctxError } = useIssueContext(projectId, issueId, pageUrl);
    if (!pageUrl) return null;
    return (
      <div style={{ marginBottom: 16 }}>
        <div style={{
          fontSize: '9px', fontWeight: 700, color: 'var(--t3)',
          textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10,
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <span style={{ flex: 1, height: 1, background: 'var(--b)' }} />
          Detected Issue
          <span style={{ flex: 1, height: 1, background: 'var(--b)' }} />
        </div>
        <CurrentStateRenderer issueContext={ctx} isLoading={isLoading} error={ctxError} />
        <div style={{ height: 14, borderBottom: '1px solid var(--b)', marginTop: 14 }} />
      </div>
    );
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text);

    setCopiedPrompt(true);

    setTimeout(() => setCopiedPrompt(false), 2000);
  }

  // Loading state

  if (loading) {
    return (
      <div className="slide-up">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 20,
          }}
        >
          <button onClick={onBack} className="tb-btn">
            ← Technical Checks
          </button>

          <span style={{ color: "var(--t3)", fontSize: 12 }}>›</span>

          <span style={{ fontSize: 12, color: "var(--t2)" }}>
            {check?.name || "Loading..."}
          </span>
        </div>

        <div style={{ padding: "40px 20px" }}>
          <div style={{ textAlign: "center" }}>
            <Skeleton className="w-16 h-16 rounded-full mx-auto mb-4" />

            <Skeleton className="h-6 w-48 mx-auto mb-2" />

            <Skeleton className="h-4 w-64 mx-auto mb-6" />

            <div className="stats-row">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="stat-tile">
                  <Skeleton className="h-8 w-12 mx-auto mb-2" />

                  <Skeleton className="h-3 w-16 mx-auto" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error state

  if (error) {
    return (
      <div className="slide-up">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 20,
          }}
        >
          <button onClick={onBack} className="tb-btn">
            ← Technical Checks
          </button>

          <span style={{ color: "var(--t3)", fontSize: 12 }}>›</span>

          <span style={{ fontSize: 12, color: "var(--t2)" }}>
            {check?.name || "Error"}
          </span>
        </div>

        <div style={{ textAlign: "center", padding: "60px 20px" }}>
          <div style={{ fontSize: 48, marginBottom: 16, color: "var(--red)" }}>
            ⚠️
          </div>

          <div
            style={{
              fontFamily: "var(--font-metric)",
              fontSize: 20,
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            Failed to Load
          </div>

          <div
            style={{
              fontSize: 14,
              color: "var(--t2)",
              maxWidth: 400,
              margin: "0 auto 24px",
            }}
          >
            {error}
          </div>

          <button onClick={onBack} className="tb-btn primary">
            ← Back to Technical Checks
          </button>
        </div>
      </div>
    );
  }

  // Special case: Passed check

  if (currentCheck?.status === "passed" || currentCheck?.status === "OK") {
    return (
      <div className="slide-up">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 20,
          }}
        >
          <button onClick={onBack} className="tb-btn">
            ← Technical Checks
          </button>

          <span style={{ color: "var(--t3)", fontSize: 12 }}>›</span>

          <span style={{ fontSize: 12, color: "var(--t2)" }}>
            {currentCheck.name}
          </span>
        </div>

        <div style={{ textAlign: "center", padding: "60px 20px" }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>✅</div>

          <div
            style={{
              fontFamily: "var(--font-metric)",
              fontSize: 24,
              fontWeight: 800,
              marginBottom: 8,
              color: "var(--green)",
            }}
          >
            All Clear!
          </div>

          <div
            style={{
              fontSize: 14,
              color: "var(--t2)",
              maxWidth: 400,
              margin: "0 auto 24px",
            }}
          >
            {currentCheck.what || currentCheck.message || "No issues detected."}
          </div>

          <div
            className="ai-card"
            style={{ maxWidth: 480, margin: "0 auto 20px", textAlign: "left" }}
          >
            <div className="ai-label">✦ ARIA Insight</div>

            <div className="ai-body">
              {currentCheck.name} is correctly configured. No action needed.
              Monitor this check on every re-audit to ensure it stays green.
            </div>
          </div>

          <button onClick={onBack} className="tb-btn primary">
            ← Back to Technical Checks
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="slide-up">
      {/* Breadcrumb */}

      <div className="detail-breadcrumb">
        <button onClick={onBack} className="tb-btn tap-target">
          ← Technical Checks
        </button>

        <span style={{ color: "var(--t3)", fontSize: 12 }}>›</span>

        <span className="detail-breadcrumb__current" style={{ fontSize: 12, color: "var(--t2)", fontWeight: 500 }}>
          {currentCheck.name}
        </span>
      </div>

      {/* Header */}

      <div style={{ marginBottom: 20 }}>
        <div className="detail-title-row" style={{ marginBottom: 14 }}>
          <div
            style={{
              width: 50,

              height: 50,

              borderRadius: 13,

              display: "grid",

              placeItems: "center",

              fontSize: 22,

              background:
                currentCheck.status === "critical"
                  ? "rgba(255,56,96,0.12)"
                  : currentCheck.status === "warning"
                    ? "rgba(255,183,3,0.10)"
                    : "rgba(0,245,160,0.08)",

              flexShrink: 0,
            }}
          >
            {currentCheck.icon || "⚙"}
          </div>

          <h2
            className="detail-title-row__title"
            style={{
              fontFamily: "var(--font-metric)",
              color: "var(--t)",
            }}
          >
            {currentCheck.name}
          </h2>

          <span
            className="detail-title-row__pill"
            style={{
              background: "rgba(0,223,255,0.09)",

              border: "1px solid rgba(0,223,255,0.18)",

              color: "#00dfff",

              borderRadius: 20,

              padding: "4px 13px",

              fontSize: 11,

              fontWeight: 600,
            }}
          >
            🗂 {currentCheck.category || "Technical"}
          </span>
        </div>
      </div>

      {/* 4 Stat Tiles */}

      <div className="detail-stat-grid">
        <div
          style={{
            background: "var(--s)",
            border: "1px solid var(--b)",
            borderRadius: 14,
            padding: "16px 18px",
          }}
        >
          <div
            style={{
              fontSize: "9.5px",

              fontWeight: 700,

              color: "var(--t3)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: 8,
            }}
          >
            PAGES AFFECTED
          </div>

          <div
            style={{
              fontFamily: "var(--font-metric)",

              fontWeight: 800,

              fontSize: 32,

              lineHeight: 1,

              color: "#ff3860",
            }}
          >
            {pages.length}
          </div>
        </div>

        <div
          style={{
            background: "var(--s)",
            border: "1px solid var(--b)",
            borderRadius: 14,
            padding: "16px 18px",
          }}
        >
          <div
            style={{
              fontSize: "9.5px",

              fontWeight: 700,

              color: "var(--t3)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: 8,
            }}
          >
            {/* Label matches what impact_percentage actually is: a real
                pages-affected ratio for page-level checks, or a fixed
                severity weight for site-wide checks (SSL/robots/sitemap) —
                never an estimated ranking/traffic recovery figure. */}
            {currentCheck.impact_basis === 'severity_tier' ? 'SITE-WIDE IMPACT' : '% OF PAGES AFFECTED'}
          </div>

          <div
            style={{
              fontFamily: "var(--font-metric)",

              fontWeight: 800,

              fontSize: 32,

              lineHeight: 1,

              color: "#00dfff",
            }}
          >
            {currentCheck.impact_percentage || 0}%
          </div>
        </div>

        <div
          style={{
            background: "var(--s)",
            border: "1px solid var(--b)",
            borderRadius: 14,
            padding: "16px 18px",
          }}
        >
          <div
            style={{
              fontSize: "9.5px",

              fontWeight: 700,

              color: "var(--t3)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: 8,
            }}
          >
            DIFFICULTY
          </div>

          <div
            style={{
              fontFamily: "var(--font-metric)",

              fontWeight: 800,

              fontSize: 32,

              lineHeight: 1,

              color:
                currentCheck.difficulty === "Easy"
                  ? "#00f5a0"
                  : currentCheck.difficulty === "Medium"
                    ? "#ffb703"
                    : "#ff3860",
            }}
          >
            {currentCheck.difficulty || "Medium"}
          </div>
        </div>

        <div
          style={{
            background: "var(--s)",
            border: "1px solid var(--b)",
            borderRadius: 14,
            padding: "16px 18px",
          }}
        >
          <div
            style={{
              fontSize: "9.5px",

              fontWeight: 700,

              color: "var(--t3)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: 8,
            }}
          >
            FIXED
          </div>

          <div
            style={{
              fontFamily: "var(--font-metric)",

              fontWeight: 800,

              fontSize: 32,

              lineHeight: 1,

              color: "#7730ed",
            }}
          >
            {fixedCount}/{totalPages}
          </div>
        </div>
      </div>

      {/* ARIA Issue Breakdown */}

      <div
        style={{
          marginBottom: 22,

          background: "linear-gradient(135deg, var(--color-brand-violet-surface), var(--color-brand-cyan-surface))",
          border: "1px solid var(--color-brand-violet-border)",
          borderRadius: 14,
          padding: "18px 22px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",

            right: 14,

            top: 12,

            fontSize: 20,

            opacity: 0.1,

            color: "#00dfff",

            pointerEvents: "none",
          }}
        >
          ✦
        </div>

        <div
          style={{
            fontSize: 9,

            fontWeight: 700,

            color: "var(--vi)",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            marginBottom: 8,
          }}
        >
          ✦ ARIA — ISSUE BREAKDOWN
        </div>

        <div style={{ fontSize: 13, color: "var(--t2)", lineHeight: 1.65 }}>
          {currentCheck.what ||
            currentCheck.message ||
            currentCheck.detail ||
            "No description available."}
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="detail-split">
        {/* Left Column - Affected URLs */}
        <div className="detail-split__main">
          <div className="flex items-center justify-between mb-3.5">
            <div className="flex items-center gap-2">
              <div className="font-dashboard text-base font-bold text-foreground">
                Affected URLs
              </div>
              <div className="bg-[var(--color-brand-cyan-surface)] border border-[var(--color-brand-cyan-border)] text-[var(--cy)] rounded-full text-[9px] font-bold px-2.5 py-0.5 ml-2">
                {openUrls.length} OPEN
              </div>
            </div>
          </div>

          {/* URL Rows — only open (unfixed) URLs */}
          {openUrls.map((page, i) => {
            const isSelected = selUrl === page.url;
            const task = taskMap[page.url];
            let badge = null;
            if (task) {
              if (task.status === 'implemented') {
                badge = (
                  <span className="bg-[rgba(157,78,221,0.08)] border border-[rgba(157,78,221,0.18)] text-[#b580ff] rounded-full text-[9px] font-bold px-2 py-0.5 ml-2 uppercase tracking-wide">
                    Implemented
                  </span>
                );
              } else if (task.status === 'reopened') {
                badge = (
                  <span className="bg-[rgba(255,56,96,0.08)] border border-[rgba(255,56,96,0.18)] text-[#ff6080] rounded-full text-[9px] font-bold px-2 py-0.5 ml-2 uppercase tracking-wide">
                    Reopened
                  </span>
                );
              } else if (task.status === 'task_created') {
                badge = (
                  <span className="bg-[rgba(0,223,255,0.08)] border border-[rgba(0,223,255,0.18)] text-[#00dfff] rounded-full text-[9px] font-bold px-2 py-0.5 ml-2 uppercase tracking-wide">
                    Active Task
                  </span>
                );
              }
            }

            return (
              <div
                key={i}
                className={`
                  flex items-center gap-2.5 p-3 mb-2 bg-card rounded-xl cursor-pointer
                  transition-all duration-200 border min-w-0
                  ${isSelected ? "bg-[var(--color-brand-violet-surface)] border-[var(--color-brand-violet-border)]" : "border-border hover:bg-[var(--color-surface-hover)]"}
                `}
                onClick={() => setSelUrl(isSelected ? null : page.url)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                    <div
                      className="font-dm-mono text-[var(--cy)] font-medium min-w-0 [overflow-wrap:anywhere]"
                      style={{ fontSize: "13px" }}
                      title={page.url}
                    >
                      {page.url}
                    </div>
                    {badge}
                  </div>
                  <div className="text-[10.5px] text-muted-foreground mt-0.5 [overflow-wrap:anywhere]">
                    {page.issue || "Issue detected on this page"}
                  </div>
                </div>
                <Link
                  href={askAgentHref({
                    source: "Technical",
                    title: check?.name || "Technical check",
                    page: page.url,
                    description: page.issue || check?.message || check?.what || "",
                    recommendation: check?.whatToDo || "",
                  })}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`See how to fix ${check?.name || "this check"} on ${page.url}: ask the AI Agent`}
                  data-testid="tech-page-seehow"
                  className="tap-target inline-flex items-center rounded-md border border-line bg-card px-2.5 py-1 text-[10px] font-bold text-indigo flex-shrink-0 mr-1.5 hover:bg-indigo-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40"
                >
                  See how
                </Link>
                <button
                  className="tap-target bg-[rgba(255,56,96,0.11)] text-[#ff3860] border border-[rgba(255,56,96,0.2)]
                           text-[10px] font-medium px-2.5 py-1 rounded-md flex-shrink-0 mr-1.5
                           transition-all duration-200 hover:bg-[rgba(255,255,255,0.15)] hover:border-[rgba(255,255,255,0.3)]"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenUrl?.(page.url);
                  }}
                >
                  Open
                </button>
                <button
                  className="tap-target bg-gradient-to-r from-[#7730ed] to-[#00dfff] text-white border-none
                           text-[10px] font-bold px-3 py-1 rounded-md flex-shrink-0
                           shadow-[0_0_12px_rgba(0,223,255,0.2)] transition-all duration-200
                           hover:-translate-y-px hover:shadow-[0_3px_16px_rgba(0,223,255,0.3)]"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelUrl(page.url);
                    setMode("ai");
                  }}
                >
                  ✦ Fix
                </button>
              </div>
            );
          })}

          {/* Progress Card */}
          <div className="mt-3.5 bg-card border border-border rounded-xl p-4">
            <div className="flex justify-between mb-2.5">
              <span className="text-xs text-muted-foreground">Remediation Progress</span>
              <span className="text-xs font-bold text-[var(--gr)]">{fixedCount}/{totalPages} Fixed</span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-2">
              <div
                className="h-full rounded-full bg-[var(--gr)] transition-all duration-1100 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            {progress === 100 && (
              <div className="text-xs text-[var(--gr)] font-semibold text-center mt-2.5">
                🎉 All issues resolved! Re-audit to confirm.
              </div>
            )}
          </div>
        </div>

        {/* Right Column - Fix Panel */}
        <div ref={fixPanelRef} className="detail-split__aside" data-selected={selUrl ? "true" : "false"}>
          <div className="bg-card border border-border rounded-2xl overflow-hidden sticky top-0">
            {/* Panel Header */}
            <div className="px-4.5 py-4 border-b border-border flex items-center justify-between">
              <div className="font-metric text-sm font-bold text-foreground">
                {selUrl ? "✦ AI Recommendation" : "Fix Assistant"}
              </div>
              {selUrl && (
                <button
                  className="tap-target bg-muted border border-border
                           rounded-md px-2 py-0.5 text-xs text-muted-foreground cursor-pointer
                           hover:bg-accent transition-colors"
                  onClick={() => {
                    setSelUrl(null);
                    recommendationMutation.reset();
                  }}
                >
                  ✕ Clear
                </button>
              )}
            </div>

            {/* Panel Body */}
            <div className="p-4.5 max-h-[calc(100vh-180px)] overflow-y-auto">

              {/* Detected Issue — rendered only when a URL is selected */}
              <IssueCurrentStateSection
                projectId={activeProject?._id}
                issueId={check.id}
                pageUrl={selUrl}
              />

              {/* 3-Tab Switcher */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 1fr",
                  border: "1px solid var(--b)",
                  borderRadius: 10,
                  overflow: "hidden",
                  marginBottom: 18,
                }}
              >
                <button
                  className="tap-target"
                  style={{
                    padding: "9px 6px",

                    fontSize: 11,

                    fontWeight: 600,

                    border: "none",

                    background:
                      mode === "ai"
                        ? "linear-gradient(135deg,#7730ed,#00dfff)"
                        : "transparent",

                    color: mode === "ai" ? "#fff" : "var(--t3)",
                    cursor: "pointer",
                    lineHeight: 1.3,
                    transition: "all 0.2s",
                    borderRight: "1px solid var(--b)",
                  }}
                  onClick={() => setMode("ai")}
                >
                  ✦ Fix with AI
                </button>

                <button
                  className="tap-target"
                  style={{
                    padding: "9px 6px",
                    fontSize: 11,
                    fontWeight: 600,
                    border: "none",
                    background: mode === "diy" ? "linear-gradient(135deg,#7730ed,#00dfff)" : "transparent",
                    color: mode === "diy" ? "#fff" : "var(--t3)",
                    cursor: "pointer",
                    lineHeight: 1.3,
                    transition: "all 0.2s",
                    borderLeft: "1px solid var(--b)",
                    borderRight: "1px solid var(--b)",
                  }}
                  onClick={() => setMode("diy")}
                >
                  🛠 DIY Guide
                </button>

                <button
                  className="tap-target"
                  style={{
                    padding: "9px 6px",
                    fontSize: 11,
                    fontWeight: 600,
                    border: "none",
                    background: mode === "help" ? "linear-gradient(135deg,#7730ed,#00dfff)" : "transparent",
                    color: mode === "help" ? "#fff" : "var(--t3)",
                    cursor: "pointer",
                    lineHeight: 1.3,
                    transition: "all 0.2s",
                    borderLeft: "1px solid var(--b)",
                  }}
                  onClick={() => setMode("help")}
                >
                  🤝 AuditIQ
                </button>
              </div>

              {/* Tab 1: Fix with AI — shared recommendation engine */}
              {mode === "ai" && (
                <IssueRecommendationPanel
                  projectId={activeProject?._id}
                  issueId={check.id}
                  issueSource="technical_check"
                  selUrl={selUrl}
                  issue={{
                    title: currentCheck.name,
                    description: currentCheck.message || currentCheck.detail || currentCheck.description,
                    category: currentCheck.category || "Technical",
                    severity: currentCheck.severity || (currentCheck.status === "Critical" ? "high" : "medium"),
                    difficulty: currentCheck.difficulty,
                    impact: currentCheck.impact_percentage,
                  }}
                  onMarkFixed={markFixed}
                  isMarkingFixed={fixMutation.isPending}
                  onCreateTask={onCreateTask}
                  isCreatingTask={isCreatingTask}
                  task={selUrl ? taskMap[selUrl] : null}
                  mutationState={{
                    isIdle,
                    isPending,
                    isSuccess,
                    isError,
                    error: mutError,
                    recommendation,
                    meta,
                  }}
                  onGenerate={() => recommendationMutation.mutate()}
                  onReset={() => recommendationMutation.reset()}
                />
              )}

              {/* _LEGACY_DELETE_BEGIN */}{false && (<div>{false ? (
                    <div>
                      {/* Stream Animation */}

                      <div
                        style={{
                          background: "rgba(0,0,0,0.4)",

                          border: "1px solid rgba(0,223,255,0.12)",

                          borderRadius: 10,

                          padding: "13px 15px",

                          minHeight: 72,

                          marginBottom: 12,

                          fontFamily: "'DM Mono', monospace",

                          fontSize: 12,

                          lineHeight: 1.7,

                          color: "#8494b0",
                        }}
                      >
                        {streamLines.map((line, i) => (
                          <div
                            key={i}
                            style={{
                              marginBottom: 3,

                              animation: "fixFadeUp 0.3s ease forwards",
                            }}
                          >
                            {line}
                          </div>
                        ))}

                        {!streamDone && (
                          <span
                            style={{
                              display: "inline-block",

                              width: 2,

                              height: 12,

                              background: "#00dfff",

                              marginLeft: 1,

                              animation: "fixBlink 1s infinite",

                              verticalAlign: "middle",
                            }}
                          />
                        )}
                      </div>

                      {streamDone && (
                        <div
                          style={{ animation: "fixFadeUp 0.3s ease forwards" }}
                        >
                          {/* Generated Fix Code Label */}

                          <div
                            style={{
                              fontSize: 10,

                              fontWeight: 700,

                              color: "#4e5f7a",

                              textTransform: "uppercase",

                              letterSpacing: "0.08em",

                              marginBottom: 8,
                            }}
                          >
                            Generated Fix Code
                          </div>

                          {/* Before/After Grid */}

                          <div
                            style={{
                              display: "grid",

                              gridTemplateColumns: "1fr 1fr",

                              gap: 8,

                              marginBottom: 12,
                            }}
                          >
                            <div
                              style={{
                                background: "rgba(255,56,96,0.06)",

                                border: "1px solid rgba(255,56,96,0.15)",

                                color: "#ffaab5",

                                borderRadius: 9,

                                padding: "11px 13px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "8.5px",

                                  fontWeight: 700,

                                  letterSpacing: "0.1em",

                                  marginBottom: 6,

                                  textTransform: "uppercase",

                                  opacity: 0.6,

                                  fontFamily: "'DM Sans', sans-serif",
                                }}
                              >
                                ❌ BEFORE
                              </div>

                              <pre
                                style={{ whiteSpace: "pre-wrap", fontSize: 10 }}
                              >
                                {currentCheck.before || "<!-- Before code -->"}
                              </pre>
                            </div>

                            <div
                              style={{
                                background: "rgba(0,245,160,0.05)",

                                border: "1px solid rgba(0,245,160,0.15)",

                                color: "#5ef7c0",

                                borderRadius: 9,

                                padding: "11px 13px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "8.5px",

                                  fontWeight: 700,

                                  letterSpacing: "0.1em",

                                  marginBottom: 6,

                                  textTransform: "uppercase",

                                  opacity: 0.6,

                                  fontFamily: "'DM Sans', sans-serif",
                                }}
                              >
                                ✅ AFTER
                              </div>

                              <pre
                                style={{ whiteSpace: "pre-wrap", fontSize: 10 }}
                              >
                                {currentCheck.after || "<!-- After code -->"}
                              </pre>
                            </div>
                          </div>

                          {/* ARIA Explanation Card */}

                          <div
                            style={{
                              background:
                                "linear-gradient(135deg, rgba(119,48,237,0.11), rgba(0,223,255,0.05))",

                              border: "1px solid rgba(119,48,237,0.22)",

                              borderRadius: 14,

                              padding: "12px 14px",

                              marginBottom: 12,

                              position: "relative",

                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                position: "absolute",

                                right: 14,

                                top: 12,

                                fontSize: 20,

                                opacity: 0.1,

                                color: "#00dfff",

                                pointerEvents: "none",
                              }}
                            >
                              ✦
                            </div>

                            <div
                              style={{
                                fontSize: 9,

                                fontWeight: 700,

                                color: "#c77dff",

                                letterSpacing: "0.12em",

                                textTransform: "uppercase",

                                marginBottom: 6,
                              }}
                            >
                              ✦ ARIA Explanation
                            </div>

                            <div
                              style={{
                                fontSize: 11.5,

                                color: "#8494b0",

                                lineHeight: 1.65,
                              }}
                            >
                              This fix resolves{" "}
                              <strong style={{ color: "#eef2ff" }}>
                                {currentCheck.name}
                              </strong>{" "}
                              on{" "}
                              <strong
                                style={{
                                  color: "#00dfff",
                                  fontFamily: "'DM Mono', monospace",
                                }}
                              >
                                {fixingUrl}
                              </strong>
                              .{" "}
                              {currentCheck.impact_basis === 'severity_tier' ? 'Site-wide impact:' : 'Pages affected:'}{" "}
                              <strong style={{ color: "#00f5a0" }}>
                                {currentCheck.impact_percentage || 0}%
                              </strong>
                              . Difficulty:{" "}
                              <strong style={{ color: "#eef2ff" }}>
                                {currentCheck.difficulty || "Medium"}
                              </strong>
                              .
                            </div>
                          </div>

                          <button
                            style={{
                              width: "100%",

                              padding: 10,

                              borderRadius: 9,

                              fontSize: "12.5px",

                              fontWeight: 600,

                              cursor: "pointer",

                              border: "none",

                              fontFamily: "'DM Sans', sans-serif",

                              display: "flex",

                              alignItems: "center",

                              justifyContent: "center",

                              gap: 6,

                              marginBottom: 7,

                              background: "rgba(0,245,160,0.1)",

                              border: "1px solid rgba(0,245,160,0.2)",

                              color: "#00f5a0",
                            }}
                            onClick={markFixed}
                          >
                            ✓ Mark as Fixed
                          </button>

                          <button
                            style={{
                              width: "100%",

                              padding: 10,

                              borderRadius: 9,

                              fontSize: "12.5px",

                              fontWeight: 600,

                              cursor: "pointer",

                              border: "none",

                              fontFamily: "'DM Sans', sans-serif",

                              display: "flex",

                              alignItems: "center",

                              justifyContent: "center",

                              gap: 6,

                              marginBottom: 7,

                              background: "rgba(255,255,255,0.065)",

                              color: "#8494b0",

                              border: "1px solid rgba(255,255,255,0.1)",
                            }}
                            onClick={() => copyToClipboard(currentCheck.after)}
                          >
                            {copiedPrompt ? "✓ Copied!" : "📋 Copy Code"}
                          </button>

                          <button
                            style={{
                              width: "100%",

                              padding: 10,

                              borderRadius: 9,

                              fontSize: "12.5px",

                              fontWeight: 600,

                              cursor: "pointer",

                              border: "none",

                              fontFamily: "'DM Sans', sans-serif",

                              display: "flex",

                              alignItems: "center",

                              justifyContent: "center",

                              gap: 6,

                              background: "rgba(255,255,255,0.065)",

                              color: "#8494b0",

                              border: "1px solid rgba(255,255,255,0.1)",
                            }}
                          >
                            👥 Send to Dev Team
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      {/* Hint Box */}

                      <div
                        style={{
                          background: "rgba(255,255,255,0.038)",

                          borderRadius: 8,

                          padding: "8px 11px",

                          fontSize: "11.5px",

                          marginBottom: 14,

                          color: selUrl ? "#00dfff" : "#4e5f7a",

                          fontFamily: selUrl
                            ? "'DM Mono', monospace"
                            : "'DM Sans', sans-serif",
                        }}
                      >
                        {selUrl
                          ? `Selected: ${selUrl}`
                          : "👆 Select a page from the list to generate a targeted AI fix"}
                      </div>

                      {/* AI Prompt Template Card */}

                      <div
                        style={{
                          background:
                            "linear-gradient(135deg, rgba(119,48,237,0.11), rgba(0,223,255,0.05))",

                          border: "1px solid rgba(119,48,237,0.22)",

                          borderRadius: 14,

                          padding: "18px 22px",

                          marginBottom: 16,

                          position: "relative",

                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",

                            right: 14,

                            top: 12,

                            fontSize: 20,

                            opacity: 0.1,

                            color: "#00dfff",

                            pointerEvents: "none",
                          }}
                        >
                          ✦
                        </div>

                        <div
                          style={{
                            fontSize: 9,

                            fontWeight: 700,

                            color: "#c77dff",

                            letterSpacing: "0.12em",

                            textTransform: "uppercase",

                            marginBottom: 8,
                          }}
                        >
                          ✦ AI PROMPT TEMPLATE
                        </div>

                        <div
                          style={{
                            fontSize: "11.5px",

                            color: "#8494b0",

                            lineHeight: 1.65,

                            marginBottom: 10,
                          }}
                        >
                          {currentCheck.aiPrompt ||
                            "Generate AI prompt for fixing this issue..."}
                        </div>

                        <button
                          style={{
                            background: "rgba(255,255,255,0.05)",

                            border: "1px solid rgba(255,255,255,0.1)",

                            borderRadius: 6,

                            padding: "4px 10px",

                            fontSize: 10,

                            color: "#8494b0",

                            cursor: "pointer",

                            marginTop: 0,
                          }}
                          onClick={() => copyToClipboard(currentCheck.aiPrompt)}
                        >
                          {copiedPrompt ? "✓ Copied!" : "📋 Copy Prompt"}
                        </button>
                      </div>

                      {/* Before/After Code Blocks */}

                      <div
                        style={{
                          display: "grid",

                          gridTemplateColumns: "1fr 1fr",

                          gap: 8,

                          marginBottom: 14,
                        }}
                      >
                        <div
                          style={{
                            background: "rgba(255,56,96,0.06)",

                            border: "1px solid rgba(255,56,96,0.15)",

                            color: "#ffaab5",

                            borderRadius: 9,

                            padding: "11px 13px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "8.5px",

                              fontWeight: 700,

                              letterSpacing: "0.1em",

                              marginBottom: 6,

                              textTransform: "uppercase",

                              opacity: 0.6,

                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            ❌ BEFORE
                          </div>

                          <pre style={{ whiteSpace: "pre-wrap", fontSize: 10 }}>
                            {currentCheck.before || "<!-- Before code -->"}
                          </pre>
                        </div>

                        <div
                          style={{
                            background: "rgba(0,245,160,0.05)",

                            border: "1px solid rgba(0,245,160,0.15)",

                            color: "#5ef7c0",

                            borderRadius: 9,

                            padding: "11px 13px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "8.5px",

                              fontWeight: 700,

                              letterSpacing: "0.1em",

                              marginBottom: 6,

                              textTransform: "uppercase",

                              opacity: 0.6,

                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            ✅ AFTER
                          </div>

                          <pre style={{ whiteSpace: "pre-wrap", fontSize: 10 }}>
                            {currentCheck.after || "<!-- After code -->"}
                          </pre>
                        </div>
                      </div>

                      <button
                        style={{
                          width: "100%",

                          padding: 10,

                          borderRadius: 9,

                          fontSize: "12.5px",

                          fontWeight: 600,

                          cursor: "pointer",

                          border: "none",

                          fontFamily: "'DM Sans', sans-serif",

                          display: "flex",

                          alignItems: "center",

                          justifyContent: "center",

                          gap: 6,

                          marginBottom: 7,

                          background: "linear-gradient(135deg,#7730ed,#00dfff)",

                          color: "#fff",

                          opacity: selUrl ? 1 : 0.5,

                          boxShadow: selUrl
                            ? "0 0 18px rgba(0,223,255,0.16)"
                            : "none",
                        }}
                        onClick={() => selUrl && startStream(selUrl)}
                      >
                        ✦ Generate Fix for {selUrl || "URL"}
                      </button>

                      <button
                        style={{
                          width: "100%",

                          padding: 10,

                          borderRadius: 9,

                          fontSize: "12.5px",

                          fontWeight: 600,

                          cursor: "pointer",

                          border: "none",

                          fontFamily: "'DM Sans', sans-serif",

                          display: "flex",

                          alignItems: "center",

                          justifyContent: "center",

                          gap: 6,

                          marginBottom: 7,

                          background:
                            "linear-gradient(135deg, rgba(119,48,237,0.28), rgba(157,78,221,0.2))",

                          color: "#c77dff",

                          border: "1px solid rgba(119,48,237,0.28)",

                          opacity: checked.length > 0 ? 1 : 0.5,
                        }}
                        onClick={() =>
                          checked.length > 0 && setShowBulkModal(true)
                        }
                      >
                        ✦ Bulk Fix ({checked.length} pages)
                      </button>

                      <button
                        style={{
                          width: "100%",

                          padding: 10,

                          borderRadius: 9,

                          fontSize: "12.5px",

                          fontWeight: 600,

                          cursor: "pointer",

                          border: "none",

                          fontFamily: "'DM Sans', sans-serif",

                          display: "flex",

                          alignItems: "center",

                          justifyContent: "center",

                          gap: 6,

                          background: "rgba(255,255,255,0.065)",

                          color: "#8494b0",

                          border: "1px solid rgba(255,255,255,0.1)",
                        }}
                      >
                        👥 Assign to Dev Team
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: legacy hardcoded DIY — dead code, replaced by DIYRenderer below */}
              {false && (
                <div>
                  {/* What to do card */}

                  <div
                    style={{
                      background:
                        "linear-gradient(135deg, rgba(119,48,237,0.11), rgba(0,223,255,0.05))",

                      border: "1px solid rgba(119,48,237,0.22)",

                      borderRadius: 14,

                      padding: "18px 22px",

                      marginBottom: 16,

                      position: "relative",

                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",

                        right: 14,

                        top: 12,

                        fontSize: 20,

                        opacity: 0.1,

                        color: "#00dfff",

                        pointerEvents: "none",
                      }}
                    >
                      ✦
                    </div>

                    <div
                      style={{
                        fontSize: 9,

                        fontWeight: 700,

                        color: "#c77dff",

                        letterSpacing: "0.12em",

                        textTransform: "uppercase",

                        marginBottom: 8,
                      }}
                    >
                      🛠 What to do
                    </div>

                    <div
                      style={{
                        fontSize: "11.5px",

                        color: "#8494b0",

                        lineHeight: 1.65,
                      }}
                    >
                      {currentCheck.whatToDo ||
                        currentCheck.what ||
                        "Follow these steps to fix the issue."}
                    </div>
                  </div>

                  {/* Step-by-Step Guide Label */}

                  <div
                    style={{
                      fontSize: 10,

                      fontWeight: 700,

                      color: "#4e5f7a",

                      textTransform: "uppercase",

                      letterSpacing: "0.08em",

                      marginBottom: 11,
                    }}
                  >
                    Step-by-Step Guide
                  </div>

                  {/* Steps */}

                  {(
                    currentCheck.diySteps || [
                      {
                        title: "Identify the issue",
                        desc: "Locate all instances where this problem occurs on your website.",
                      },

                      {
                        title: "Apply the fix",
                        desc: "Implement the recommended changes using the provided code examples.",
                      },

                      {
                        title: "Test and verify",
                        desc: "Check that the fix works correctly and doesn't break anything else.",
                      },
                    ]
                  ).map((step, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",

                        gap: 10,

                        alignItems: "flex-start",

                        marginBottom: 13,
                      }}
                    >
                      <div
                        style={{
                          width: 22,

                          height: 22,

                          borderRadius: "50%",

                          background: "linear-gradient(135deg,#7730ed,#00dfff)",

                          display: "grid",

                          placeItems: "center",

                          fontSize: 10,

                          fontWeight: 800,

                          color: "#fff",

                          flexShrink: 0,

                          marginTop: 1,

                          fontFamily: "var(--font-metric)",
                        }}
                      >
                        {i + 1}
                      </div>

                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontSize: "12.5px",

                            fontWeight: 600,

                            marginBottom: 2,

                            color: "#eef2ff",
                          }}
                        >
                          {step.title}
                        </div>

                        <div
                          style={{
                            fontSize: "11.5px",

                            color: "#8494b0",

                            lineHeight: 1.55,
                          }}
                        >
                          {step.desc}
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Before/After */}

                  <div
                    style={{
                      display: "grid",

                      gridTemplateColumns: "1fr 1fr",

                      gap: 8,

                      marginTop: 14,
                    }}
                  >
                    <div
                      style={{
                        background: "rgba(255,56,96,0.06)",

                        border: "1px solid rgba(255,56,96,0.15)",

                        color: "#ffaab5",

                        borderRadius: 9,

                        padding: "11px 13px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "8.5px",

                          fontWeight: 700,

                          letterSpacing: "0.1em",

                          marginBottom: 6,

                          textTransform: "uppercase",

                          opacity: 0.6,

                          fontFamily: "'DM Sans', sans-serif",
                        }}
                      >
                        ❌ BEFORE
                      </div>

                      <pre style={{ whiteSpace: "pre-wrap", fontSize: 9.5 }}>
                        {currentCheck.before || "<!-- Before code -->"}
                      </pre>
                    </div>

                    <div
                      style={{
                        background: "rgba(0,245,160,0.05)",

                        border: "1px solid rgba(0,245,160,0.15)",

                        color: "#5ef7c0",

                        borderRadius: 9,

                        padding: "11px 13px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "8.5px",

                          fontWeight: 700,

                          letterSpacing: "0.1em",

                          marginBottom: 6,

                          textTransform: "uppercase",

                          opacity: 0.6,

                          fontFamily: "'DM Sans', sans-serif",
                        }}
                      >
                        ✅ AFTER
                      </div>

                      <pre style={{ whiteSpace: "pre-wrap", fontSize: 9.5 }}>
                        {currentCheck.after || "<!-- After code -->"}
                      </pre>
                    </div>
                  </div>

                  <button
                    style={{
                      width: "100%",

                      padding: 10,

                      borderRadius: 9,

                      fontSize: "12.5px",

                      fontWeight: 600,

                      cursor: "pointer",

                      border: "none",

                      fontFamily: "'DM Sans', sans-serif",

                      display: "flex",

                      alignItems: "center",

                      justifyContent: "center",

                      gap: 6,

                      marginBottom: 7,

                      background: "linear-gradient(135deg,#7730ed,#00dfff)",

                      color: "#fff",

                      boxShadow: "0 0 18px rgba(0,223,255,0.16)",
                    }}
                  >
                    📥 Download Full Checklist
                  </button>

                  <button
                    style={{
                      width: "100%",

                      padding: 10,

                      borderRadius: 9,

                      fontSize: "12.5px",

                      fontWeight: 600,

                      cursor: "pointer",

                      border: "none",

                      fontFamily: "'DM Sans', sans-serif",

                      display: "flex",

                      alignItems: "center",

                      justifyContent: "center",

                      gap: 6,

                      marginBottom: 7,

                      background: "rgba(255,255,255,0.065)",

                      color: "#8494b0",

                      border: "1px solid rgba(255,255,255,0.1)",
                    }}
                    onClick={() => copyToClipboard(currentCheck.after)}
                  >
                    📋 Copy Code Fix
                  </button>

                  <button
                    style={{
                      width: "100%",

                      padding: 10,

                      borderRadius: 9,

                      fontSize: "12.5px",

                      fontWeight: 600,

                      cursor: "pointer",

                      border: "none",

                      fontFamily: "'DM Sans', sans-serif",

                      display: "flex",

                      alignItems: "center",

                      justifyContent: "center",

                      gap: 6,

                      background: "rgba(255,255,255,0.065)",

                      color: "#8494b0",

                      border: "1px solid rgba(255,255,255,0.1)",
                    }}
                    onClick={() => setMode("ai")}
                  >
                    ✦ Switch to AI Fix
                  </button>
                </div>)}{/* _LEGACY_DELETE_END */}

              {/* Tab 2: DIY Guide — powered by AI recommendation data */}
              {mode === "diy" && recommendation && (
                <DIYRenderer
                  recommendation={recommendation}
                  issue={{ title: currentCheck.name, description: currentCheck.message }}
                />
              )}
              {mode === "diy" && !recommendation && (
                <div style={{ padding: "20px", textAlign: "center", color: "rgba(255,255,255,0.35)", fontSize: "11.5px", lineHeight: 1.65 }}>
                  Generate an AI recommendation first to access the DIY guide.
                </div>
              )}

              {/* Tab 3: AuditIQ Help */}

              {mode === "help" && (
                <div>
                  {/* Centered Header Section */}

                  <div
                    style={{
                      textAlign: "center",

                      padding: "16px 0 18px",
                    }}
                  >
                    <div
                      style={{
                        width: 52,

                        height: 52,

                        borderRadius: 14,

                        background: "linear-gradient(135deg,#7730ed,#00dfff)",

                        display: "grid",

                        placeItems: "center",

                        fontSize: 24,

                        margin: "0 auto 12px",
                      }}
                    >
                      🤝
                    </div>

                    <div
                      style={{
                        fontFamily: "var(--font-metric)",

                        fontSize: 17,

                        fontWeight: 800,

                        marginBottom: 6,
                      }}
                    >
                      Let AuditIQ Fix It
                    </div>

                    <div style={{ fontSize: 12, color: "var(--t2)", lineHeight: 1.6 }}>
                      Our technical team will resolve{" "}
                      <strong style={{ color: "var(--t)" }}>{currentCheck.name}</strong>{" "}
                      across all {openUrls.length} affected pages — with QA
                      verification and a before/after report.
                    </div>
                  </div>

                  {/* Service Options */}

                  {[
                    {
                      icon: "⚡",

                      title: "Express Fix",

                      desc: "Fix all pages in 24 hours",

                      tag: "Most Popular",

                      tc: "#00dfff",

                      bg: "rgba(0,223,255,0.12)",
                    },

                    {
                      icon: "🔍",

                      title: "Technical Audit + Fix",

                      desc: "Full review then implement fixes with docs",

                      tag: "Comprehensive",

                      tc: "#c77dff",

                      bg: "rgba(119,48,237,0.12)",
                    },

                    {
                      icon: "♾",

                      title: "Monthly Maintenance",

                      desc: "Ongoing fixes + monitoring + alerts",

                      tag: "Best Value",

                      tc: "#00f5a0",

                      bg: "rgba(0,245,160,0.08)",
                    },
                  ].map((option, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",

                        alignItems: "center",

                        gap: 12,

                        padding: "13px 14px",

                        marginBottom: 9,

                        background: "var(--s)",
                        border: "1px solid var(--b)",
                        borderRadius: 11,
                        cursor: "pointer",
                        transition: "all 0.2s",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = "var(--border2)";
                        e.currentTarget.style.transform = "translateX(2px)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "var(--b)";
                        e.currentTarget.style.transform = "translateX(0)";
                      }}
                    >
                      <div
                        style={{
                          width: 38,

                          height: 38,

                          borderRadius: 10,

                          display: "grid",

                          placeItems: "center",

                          fontSize: 20,

                          background: option.bg,

                          flexShrink: 0,
                        }}
                      >
                        {option.icon}
                      </div>

                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontWeight: 700,

                            fontSize: 13,

                            marginBottom: 2,
                          }}
                        >
                          {option.title}
                        </div>

                        <div
                          style={{
                            fontSize: 11,

                            color: "var(--t3)",
                          }}
                        >
                          {option.desc}
                        </div>
                      </div>

                      <span
                        style={{
                          borderRadius: 20,

                          padding: "2px 9px",

                          fontSize: "9.5px",

                          fontWeight: 600,

                          color: option.tc,

                          background: `${option.tc}12`,

                          border: `1px solid ${option.tc}18`,
                        }}
                      >
                        {option.tag}
                      </span>
                    </div>
                  ))}

                  <button
                    style={{
                      width: "100%",

                      padding: 10,

                      borderRadius: 9,

                      fontSize: "12.5px",

                      fontWeight: 600,

                      cursor: "pointer",

                      border: "none",

                      fontFamily: "'DM Sans', sans-serif",

                      display: "flex",

                      alignItems: "center",

                      justifyContent: "center",

                      gap: 6,

                      marginBottom: 7,

                      background: "linear-gradient(135deg,#7730ed,#00dfff)",

                      color: "#fff",

                      boxShadow: "0 0 18px rgba(0,223,255,0.16)",
                    }}
                  >
                    🚀 Request Expert Fix
                  </button>

                  <button
                    style={{
                      width: "100%",

                      padding: 10,

                      borderRadius: 9,

                      fontSize: "12.5px",

                      fontWeight: 600,

                      cursor: "pointer",

                      border: "none",

                      fontFamily: "'DM Sans', sans-serif",

                      display: "flex",

                      alignItems: "center",

                      justifyContent: "center",

                      gap: 6,

                      marginBottom: 7,

                      background:
                        "linear-gradient(135deg, rgba(119,48,237,0.28), rgba(157,78,221,0.2))",

                      color: "var(--vi)",
                      border: "1px solid var(--color-brand-violet-border)",
                    }}
                  >
                    📅 Book a Strategy Call
                  </button>

                  <button
                    style={{
                      width: "100%",
                      padding: 10,
                      borderRadius: 9,
                      fontSize: "12.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                      background: "var(--s2)",
                      color: "var(--t2)",
                      border: "1px solid var(--b)",
                    }}
                    onClick={() => setMode("ai")}
                  >
                    ← Back to AI Fix
                  </button>

                  {/* Green Info Strip */}
                  <div
                    style={{
                      background: "var(--color-status-success-surface)",
                      border: "1px solid var(--color-status-success-border)",
                      borderRadius: 9,
                      padding: "10px 12px",
                      marginTop: 12,
                      fontSize: 11,
                      color: "var(--gr)",
                      textAlign: "center",
                    }}
                  >
                    ✓ Includes before/after screenshots + 30-day rank tracking
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bulk Fix Modal — removed, replaced by per-URL fix flow matching On-Page Issues */}
        {false && (
          <div
            style={{
              position: "fixed",

              inset: 0,

              background: "rgba(0,0,0,0.75)",

              backdropFilter: "blur(10px)",

              display: "flex",

              alignItems: "center",

              justifyContent: "center",

              zIndex: 9999,

              padding: 20,
            }}
          >
            <div
              style={{
                background: "var(--s)",
                border: "1px solid var(--color-brand-violet-border)",
                borderRadius: 16,
                padding: 26,
                maxWidth: 520,
                width: "100%",
                animation: "fixSlideUp 0.3s ease",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-metric)",

                  fontSize: 19,

                  fontWeight: 800,

                  marginBottom: 6,
                }}
              >
                ✦ Bulk AI Fix
              </div>

              <div
                style={{
                  fontSize: "12.5px",

                  color: "#8494b0",

                  marginBottom: 18,
                }}
              >
                Generating fixes for {checked.length} pages —{" "}
                {currentCheck.name}
              </div>

              <div
                style={{
                  maxHeight: 280,

                  overflowY: "auto",

                  marginBottom: 16,
                }}
              >
                {checked.map((url, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      padding: "8px 11px",
                      marginBottom: 7,
                      background: "var(--s2)",
                      border: "1px solid var(--b)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: "var(--gr)" }}>✓</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", color: "var(--cy)", flex: 1, fontSize: 11 }}>
                      {url}
                    </span>
                    <span style={{ background: "var(--color-status-success-surface)", border: "1px solid var(--color-status-success-border)", color: "var(--gr)", borderRadius: 20, fontSize: 9, fontWeight: 600, padding: "2px 7px" }}>
                      Fix ready
                    </span>
                  </div>
                ))}
              </div>

              <button
                style={{
                  width: "100%",

                  padding: 10,

                  borderRadius: 9,

                  fontSize: "12.5px",

                  fontWeight: 600,

                  cursor: "pointer",

                  border: "none",

                  fontFamily: "'DM Sans', sans-serif",

                  display: "flex",

                  alignItems: "center",

                  justifyContent: "center",

                  gap: 6,

                  marginBottom: 8,

                  background: "linear-gradient(135deg,#7730ed,#00dfff)",

                  color: "#fff",

                  boxShadow: "0 0 18px rgba(0,223,255,0.16)",
                }}
                onClick={() => bulkFixMutation.mutate(checked)}
                disabled={bulkFixMutation.isPending}
              >
                ✓ Apply All Fixes ({checked.length} pages)
              </button>

              <button
                style={{
                  width: "100%",

                  padding: 10,

                  borderRadius: 9,

                  fontSize: "12.5px",

                  fontWeight: 600,

                  cursor: "pointer",

                  border: "none",

                  fontFamily: "'DM Sans', sans-serif",

                  display: "flex",

                  alignItems: "center",

                  justifyContent: "center",

                  gap: 6,

                  background: "var(--s2)",
                  color: "var(--t2)",
                  border: "1px solid var(--b)",
                }}
                onClick={() => setShowBulkModal(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {toast && createPortal(
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />,
        document.body
      )}
    </div>
  );
}
