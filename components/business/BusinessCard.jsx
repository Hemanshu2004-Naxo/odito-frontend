"use client";

import React from 'react';
import { MapPin, Globe, Phone, Star } from 'lucide-react';

/**
 * BusinessCard Component
 *
 * One Google Places result in ARIAChat's business verification step.
 * Styled with theme tokens (styles/components/chat.css, .biz-card*) so it
 * reads on both the light and dark onboarding themes. Every detail row is
 * rendered only when that field has a real value: no bare icons, no blank
 * lines for a missing phone/address/rating.
 */

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

export const displayAddress = (business) => {
  const address = clean(business?.address);
  if (address) return address;
  return [business?.city, business?.state, business?.country].map(clean).filter(Boolean).join(', ');
};

export const displayWebsite = (website) =>
  clean(website).replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

const BusinessCard = ({ business, onSelect, isBestMatch = false }) => {
  const name = clean(business?.name);
  const address = displayAddress(business);
  const website = clean(business?.website);
  const phone = clean(business?.phone);
  const rating = Number(business?.rating);
  const hasRating = Number.isFinite(rating) && rating > 0;
  const reviewCount = Number(business?.reviewCount);

  return (
    <div className={`biz-card${isBestMatch ? ' biz-card--best' : ''}`} data-testid="business-card">
      {isBestMatch && <span className="biz-card-badge">Best match</span>}

      <h3 className="biz-card-name">{name || displayWebsite(website) || 'Unnamed business'}</h3>

      {(address || website || phone || hasRating) && (
        <ul className="biz-card-details">
          {address && (
            <li>
              <MapPin size={14} aria-hidden="true" />
              <span>{address}</span>
            </li>
          )}
          {hasRating && (
            <li>
              <Star size={14} aria-hidden="true" className="biz-card-star" />
              <span>
                {rating.toFixed(1)}
                {Number.isFinite(reviewCount) && reviewCount > 0 && ` (${reviewCount.toLocaleString()} reviews)`}
              </span>
            </li>
          )}
          {website && (
            <li>
              <Globe size={14} aria-hidden="true" />
              <a href={website} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                {displayWebsite(website)}
              </a>
            </li>
          )}
          {phone && (
            <li>
              <Phone size={14} aria-hidden="true" />
              <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a>
            </li>
          )}
        </ul>
      )}

      <button type="button" className="chat-button chat-button--primary biz-card-select" onClick={() => onSelect?.(business)}>
        Yes, this is my business
      </button>
    </div>
  );
};

export default BusinessCard;
