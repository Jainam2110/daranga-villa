"use client";

import React from "react";
import Link from "next/link";

interface PromotionalStripProps {
  ctaHref?: string;
  className?: string;
}

const MARQUEE_ITEMS = [
  "Best Direct Rates",
  "Complimentary Artisanal Breakfast",
  "Private Infinity Pools",
  "24/7 Dedicated Caretaker",
  "Scenic Mountain Views",
  "Bespoke Poolside Dining",
];

export function PromotionalStrip({
  ctaHref = "/villas",
  className = "",
}: PromotionalStripProps) {
  const renderItems = (prefix: string) =>
    MARQUEE_ITEMS.map((item, idx) => (
      <span
        key={`${prefix}-${idx}`}
        className="inline-flex items-center gap-6 sm:gap-8 pr-6 sm:pr-8 whitespace-nowrap"
      >
        <span className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.2em] text-[#FCFBF9]">
          {item}
        </span>
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rounded-full bg-[#EFA1AA] flex-shrink-0"
        />
      </span>
    ));

  return (
    <Link
      href={ctaHref}
      aria-label="Direct Booking Privileges — Explore Villas"
      className={`block w-full overflow-hidden py-3 sm:py-3.5 bg-[#202020] dark:bg-[#121212] border-y border-[#383838]/70 select-none ${className}`}
    >
      <div className="animate-marquee">
        <div className="flex items-center">{renderItems("a")}</div>
        <div className="flex items-center" aria-hidden="true">
          {renderItems("b")}
        </div>
      </div>
    </Link>
  );
}
