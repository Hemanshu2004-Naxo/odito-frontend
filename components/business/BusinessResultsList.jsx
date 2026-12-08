"use client";

import React, { useState } from 'react';
import BusinessCard from './BusinessCard.jsx';

/**
 * BusinessResultsList Component
 *
 * The business search results under ARIAChat's "I found N businesses" bubble
 * (the bubble already states the count, so there is no header here).
 * Shows the top 3, lets the user reveal the rest, and always offers
 * "None of these" once, below the list. Styles: .biz-* in chat.css.
 */

const VISIBLE_DEFAULT = 3;

const BusinessResultsList = ({
  results,
  onSelect,
  onShowMore,
  onNone,
  searchQuery,
  isLoading = false
}) => {
  const [showAllResults, setShowAllResults] = useState(false);

  if (isLoading) {
    return (
      <div className="biz-results biz-results--status" role="status">
        <div className="biz-results-status-title">Searching for businesses…</div>
        {searchQuery && <div className="biz-results-status-sub">Finding the best matches for "{searchQuery}"</div>}
      </div>
    );
  }

  if (!results || results.length === 0) {
    return (
      <div className="biz-results biz-results--status">
        <div className="biz-results-status-title">No businesses found</div>
        {searchQuery && <div className="biz-results-status-sub">We couldn't find any businesses matching "{searchQuery}"</div>}
        <button type="button" className="chat-button chat-button--secondary" onClick={() => onNone?.()}>
          Try different search terms
        </button>
      </div>
    );
  }

  const hasMoreResults = results.length > VISIBLE_DEFAULT;
  const visibleResults = showAllResults ? results : results.slice(0, VISIBLE_DEFAULT);
  const hiddenCount = results.length - VISIBLE_DEFAULT;

  const handleShowMore = () => {
    if (hasMoreResults && !showAllResults) setShowAllResults(true);
    else onShowMore?.();
  };

  return (
    <div className="biz-results">
      {visibleResults.map((business, index) => (
        <BusinessCard
          key={business.placeId || index}
          business={business}
          onSelect={(b) => onSelect?.(b)}
          isBestMatch={index === 0}
        />
      ))}

      <div className="biz-results-footer">
        {hasMoreResults && !showAllResults && (
          <button type="button" className="biz-results-link" onClick={handleShowMore}>
            Show {hiddenCount} more result{hiddenCount !== 1 ? 's' : ''}
          </button>
        )}
        <button type="button" className="biz-results-link biz-results-link--muted" onClick={() => onNone?.()}>
          {results.length === 1 ? "No, that's not my business" : 'None of these are my business'}
        </button>
      </div>
    </div>
  );
};

export default BusinessResultsList;
