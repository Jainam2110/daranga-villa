"use client";

import React, { useEffect, useRef, useState } from "react";

interface LuxuryGuestPopoverProps {
  guests: number;
  maxGuests?: number;
  onChangeGuests: (newGuests: number) => void;
  onClose: () => void;
}

export function LuxuryGuestPopover({
  guests,
  maxGuests = 12,
  onChangeGuests,
  onClose,
}: LuxuryGuestPopoverProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [childrenCount, setChildrenCount] = useState<number>(0);

  const safeChildren = Math.min(childrenCount, Math.max(0, guests - 1));
  const adults = Math.max(1, guests - safeChildren);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const totalGuests = adults + safeChildren;

  const updateCounts = (nextAdults: number, nextChildren: number) => {
    const clampedAdults = Math.max(1, nextAdults);
    const clampedChildren = Math.max(0, nextChildren);
    if (clampedAdults + clampedChildren > maxGuests) return;
    setChildrenCount(clampedChildren);
    onChangeGuests(clampedAdults + clampedChildren);
  };

  return (
    <div
      ref={containerRef}
      className="absolute top-full right-0 mt-3 z-50 w-76 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] rounded-[16px] p-4 sm:p-5 shadow-xl animate-in fade-in zoom-in-95 duration-150 text-[#202020] dark:text-white"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[#E8E8E8] dark:border-[#383838] mb-3">
        <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#202020] dark:text-white">
          Guest Selection
        </span>
        <span className="text-[10px] text-[#777777] dark:text-[#BDBDBD] font-light">
          {totalGuests} / Max {maxGuests}
        </span>
      </div>

      {/* Adults (Ages 13+) */}
      <div className="flex items-center justify-between py-2.5 border-b border-[#E8E8E8]/70 dark:border-[#383838]/70">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-[#202020] dark:text-white">Adults</p>
          <p className="text-[11px] text-[#777777] dark:text-[#BDBDBD] font-light">Ages 13 or above</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => updateCounts(adults - 1, safeChildren)}
            disabled={adults <= 1}
            aria-label="Decrease adults count"
            className="w-8 h-8 rounded-full border border-[#DCDCDC] dark:border-[#383838] flex items-center justify-center text-sm font-semibold transition-all text-[#202020] dark:text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#F7F7F6] dark:hover:bg-[#171717] cursor-pointer"
          >
            −
          </button>
          <span className="w-6 text-center text-sm font-bold text-[#202020] dark:text-white">
            {adults}
          </span>
          <button
            type="button"
            onClick={() => updateCounts(adults + 1, safeChildren)}
            disabled={totalGuests >= maxGuests}
            aria-label="Increase adults count"
            className="w-8 h-8 rounded-full border border-[#DCDCDC] dark:border-[#383838] flex items-center justify-center text-sm font-semibold transition-all text-[#202020] dark:text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#F7F7F6] dark:hover:bg-[#171717] cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      {/* Children (Ages 2-12) */}
      <div className="flex items-center justify-between py-2.5">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-[#202020] dark:text-white">Children</p>
          <p className="text-[11px] text-[#777777] dark:text-[#BDBDBD] font-light">Ages 2 – 12</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => updateCounts(adults, safeChildren - 1)}
            disabled={safeChildren <= 0}
            aria-label="Decrease children count"
            className="w-8 h-8 rounded-full border border-[#DCDCDC] dark:border-[#383838] flex items-center justify-center text-sm font-semibold transition-all text-[#202020] dark:text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#F7F7F6] dark:hover:bg-[#171717] cursor-pointer"
          >
            −
          </button>
          <span className="w-6 text-center text-sm font-bold text-[#202020] dark:text-white">
            {safeChildren}
          </span>
          <button
            type="button"
            onClick={() => updateCounts(adults, safeChildren + 1)}
            disabled={totalGuests >= maxGuests}
            aria-label="Increase children count"
            className="w-8 h-8 rounded-full border border-[#DCDCDC] dark:border-[#383838] flex items-center justify-center text-sm font-semibold transition-all text-[#202020] dark:text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#F7F7F6] dark:hover:bg-[#171717] cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      <div className="pt-4 border-t border-[#E8E8E8] dark:border-[#383838] mt-3 text-right">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 bg-[#202020] hover:bg-[#171717] text-white dark:bg-white dark:hover:bg-stone-200 dark:text-[#202020] font-semibold text-xs uppercase tracking-wider rounded-[8px] transition-colors cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
