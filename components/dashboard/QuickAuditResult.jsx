import React, { useRef, useEffect } from "react";
import s from "./QuickAuditResult.module.css";
import HeroSection from "./quick-audit/HeroSection";
import HomepageVideoSection from "./quick-audit/HomepageVideoSection";
import ExportPdfButton from "./quick-audit/ExportPdfButton";
// import RecommendationsSection from "./quick-audit/RecommendationsSection"; // HIDDEN FOR NOW
import OnPageSeoSection from "./quick-audit/OnPageSeoSection";
import TechnicalSection from "./quick-audit/TechnicalSection";
import GeoSection from "./quick-audit/GeoSection";
import PerformanceSection from "./quick-audit/PerformanceSection";
import AccessibilitySection from "./quick-audit/AccessibilitySection";
import SocialSection from "./quick-audit/SocialSection";
import LocalSeoSection from "./quick-audit/LocalSeoSection";
import SecuritySection from "./quick-audit/SecuritySection";
import KeywordsSection from "./quick-audit/KeywordsSection";
//import ChildPagesSection from "./quick-audit/ChildPagesSection";

export default function QuickAuditResult({ data, businessContext }) {
  const resultRef = useRef(null);

  useEffect(() => {
    // Auto-scroll to results after component mounts with a delay
    const timer = setTimeout(() => {
      if (resultRef.current) {
        // Calculate offset to prevent navbar overlap (80px)
        const offset = 80;
        const elementPosition = resultRef.current.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - offset;

        window.scrollTo({
          top: offsetPosition,
          behavior: "smooth"
        });
      }
    }, 250); // 250ms delay to ensure UI is rendered

    return () => clearTimeout(timer);
  }, []);

  return (
    <div ref={resultRef} className={s.wrap}>


      {/* Audit Title + Export PDF */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-2">
        <div className={s.auditTitle} style={{ marginBottom: 0 }}>
          Audit Results for <span>{data.page_info?.url || data.url || 'Unknown URL'}</span>
        </div>
        <ExportPdfButton auditId={data._audit_id} auditKey={data._audit_key} />
      </div>

      {/* Hero Section */}
      <HeroSection data={data} />

      {/* Homepage Audit Video Report — starts by itself on the backend once Accessibility finishes (PageSpeed is not waited for) */}
      <HomepageVideoSection
        auditId={data._audit_id}
        auditKey={data._audit_key}
        auditRunning={data.accessibility_metrics?.status === "processing"}
      />

      {/* Google page-1 keywords (DataForSEO) — loads on its own, never blocks the audit */}
      <div className="pb-12">
        <KeywordsSection auditId={data._audit_id} auditKey={data._audit_key} businessContext={businessContext} />
      </div>

      {/* Sections */}
      {/* <RecommendationsSection data={data} /> */}
      <OnPageSeoSection data={data} />
      
      {/* Technical Section */}
      <div className="pt-12">
        <TechnicalSection data={data} />
      </div>
      
      {/* Security Section */}
      <div className="pt-12">
        <SecuritySection data={data} />
      </div>
      
      <GeoSection data={data} />
      <PerformanceSection data={data} />
      <AccessibilitySection data={data} />
      <SocialSection data={data} />
      <LocalSeoSection data={data} businessContext={businessContext} auditId={data._audit_id} auditKey={data._audit_key} />
      {/* <ChildPagesSection /> */}

      <div style={{ height: "40px" }}></div>
    </div>
  );
}
