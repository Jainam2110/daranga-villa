"use client";

import React, { useRef, useState, useCallback } from "react";
import { Villa } from "@/types/villa";
import { VillaCard } from "@/components/ui/villa-card";

interface VillaCardsCarouselProps {
  villas: Villa[];
  onViewClick?: (villaId: string) => void;
  className?: string;
  gridClassName?: string;
}

export function VillaCardsCarousel({
  villas,
  onViewClick,
  className = "",
  gridClassName = "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8",
}: VillaCardsCarouselProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el || villas.length <= 1) return;

    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) {
      setScrollProgress(0);
      setActiveIndex(0);
      return;
    }

    const ratio = Math.min(Math.max(el.scrollLeft / maxScroll, 0), 1);
    setScrollProgress(ratio);
    setActiveIndex(
      Math.min(Math.round(ratio * (villas.length - 1)), villas.length - 1)
    );
  }, [villas.length]);

  if (!villas || villas.length === 0) {
    return null;
  }

  return (
    <div className={`w-full min-w-0 ${className}`}>
      {/* Mobile: Edge-bleed Peek Swipeable Carousel (< md) | Desktop: Multi-column Grid (md+) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className={`
          flex md:grid
          overflow-x-auto md:overflow-visible
          snap-x snap-mandatory md:snap-none
          scrollbar-none scroll-touch-pan
          gap-3.5 sm:gap-4 md:gap-8
          pb-2 md:pb-0
          -mx-4 px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0
          ${gridClassName}
        `}
      >
        {villas.map((villa, idx) => (
          <div
            key={villa.id || villa._id || idx}
            className="w-[76vw] sm:w-[58vw] md:w-auto min-w-[260px] flex-shrink-0 snap-start md:snap-align-none"
          >
            <VillaCard villa={villa} onViewClick={onViewClick} />
          </div>
        ))}
      </div>

      {/* Mobile Scroll Hint + Progress Bar (when multiple villas exist, no dots or <> arrows) */}
      {villas.length > 1 && (
        <div className="flex md:hidden items-center justify-between gap-3 pt-3 px-1 select-none">
          <span className="text-[11px] font-medium text-[#66635F] dark:text-[#BDBDBD] tabular-nums">
            {activeIndex + 1} of {villas.length} Villas
          </span>

          <div className="flex-1 max-w-[120px] h-[3px] rounded-full bg-[#E8E8E8] dark:bg-[#383838] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#202020] dark:bg-[#EFA1AA] transition-all duration-150"
              style={{
                width: `${Math.round(
                  (1 / villas.length +
                    scrollProgress * (1 - 1 / villas.length)) *
                    100
                )}%`,
              }}
            />
          </div>

          <span className="text-[11px] font-medium text-[#202020] dark:text-[#EFA1AA]">
            Swipe &rarr;
          </span>
        </div>
      )}
    </div>
  );
}
