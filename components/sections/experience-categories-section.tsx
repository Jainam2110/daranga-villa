"use client";

import React from "react";
import {
  Waves,
  Mountain,
  Sunset,
  Compass,
  Trees,
  Landmark,
  Droplets,
  Crown,
  X,
} from "lucide-react";
import { Container } from "@/components/ui/container";

export interface DestinationCategory {
  id: string;
  name: string;
  tagline: string;
  keywords: string[];
  iconType:
    | "lake"
    | "hills"
    | "palace"
    | "valley"
    | "nature"
    | "pool"
    | "sunset"
    | "heritage";
}

export const DESTINATION_CATEGORIES: DestinationCategory[] = [
  {
    id: "lake-pichola",
    name: "Lake Pichola",
    tagline: "Lakeside Sanctuaries",
    keywords: ["pichola", "lake", "lakeview", "water", "sunset"],
    iconType: "lake",
  },
  {
    id: "tiger-hills",
    name: "Tiger Hills",
    tagline: "Hillside Solitude",
    keywords: ["tiger", "hills", "mountain", "aravalli", "heights"],
    iconType: "hills",
  },
  {
    id: "fatehsagar",
    name: "Fateh Sagar",
    tagline: "Lake Promenade",
    keywords: ["fateh", "sagar", "lake", "waterfront", "walks"],
    iconType: "sunset",
  },
  {
    id: "aravalli-valleys",
    name: "Aravalli Hills",
    tagline: "Valley Panorama",
    keywords: ["aravalli", "valley", "hills", "nature", "peace"],
    iconType: "valley",
  },
  {
    id: "rayta-hills",
    name: "Rayta Hills",
    tagline: "Rolling Green Valleys",
    keywords: ["rayta", "hills", "nature", "clouds", "scenic"],
    iconType: "nature",
  },
  {
    id: "sajjangarh",
    name: "Monsoon Palace",
    tagline: "Royal Sunset Ridge",
    keywords: ["sajjangarh", "monsoon", "palace", "heritage", "view"],
    iconType: "palace",
  },
  {
    id: "private-pool",
    name: "Private Pool",
    tagline: "Exclusive Aquatic Stays",
    keywords: ["pool", "swimming", "private pool", "infinity"],
    iconType: "pool",
  },
  {
    id: "royal-heritage",
    name: "Royal Heritage",
    tagline: "Mewari Grandeur",
    keywords: ["heritage", "royal", "mewari", "architecture", "suite"],
    iconType: "heritage",
  },
];

// Backward-compatible alias
export const EXPERIENCE_CATEGORIES = DESTINATION_CATEGORIES;

interface ExperienceCategoriesSectionProps {
  selectedCategory: string | null;
  onSelectCategory: (categoryId: string | null) => void;
  className?: string;
}

const ICON_MAP: Record<DestinationCategory["iconType"], React.ElementType> = {
  lake: Waves,
  hills: Mountain,
  sunset: Sunset,
  valley: Compass,
  nature: Trees,
  palace: Landmark,
  pool: Droplets,
  heritage: Crown,
};

export function ExperienceCategoriesSection({
  selectedCategory,
  onSelectCategory,
  className = "",
}: ExperienceCategoriesSectionProps) {
  const handleCategoryClick = (id: string) => {
    const nextVal = selectedCategory === id ? null : id;
    onSelectCategory(nextVal);
    const el = document.getElementById("villas");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section
      className={`py-5 sm:py-7 bg-white dark:bg-[#171717] text-[#202020] dark:text-white select-none ${className}`}
    >
      <Container>
        <div className="flex items-center justify-between gap-3 mb-3.5 px-1">
          <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#202020] dark:text-white tracking-tight">
            Browse by Location &amp; Mood
          </h2>

          {selectedCategory && (
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#777777] hover:text-[#C94A4A] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Single-row Clean Pill Strip */}
        <div className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto scrollbar-none scroll-touch-pan -mx-4 px-4 sm:mx-0 sm:px-0 lg:flex-wrap">
          {DESTINATION_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const Icon = ICON_MAP[cat.iconType];

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.id)}
                aria-pressed={isSelected}
                className={`group inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-medium whitespace-nowrap flex-shrink-0 transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? "bg-[#202020] dark:bg-white text-white dark:text-[#202020] border-[#202020] dark:border-white shadow-xs"
                    : "bg-[#FCFBF9] dark:bg-[#202020] text-[#444444] dark:text-[#D4D4D4] border-[#E8E8E8] dark:border-[#383838] hover:border-[#202020] dark:hover:border-white hover:text-[#202020] dark:hover:text-white"
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 flex-shrink-0 ${
                    isSelected
                      ? "text-[#EFA1AA] dark:text-[#202020]"
                      : "text-[#C89D7C] dark:text-[#EFA1AA]"
                  }`}
                />
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
