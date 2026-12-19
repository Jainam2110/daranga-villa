"use client";

import React from "react";
import Link from "next/link";
import { Star, Quote, ExternalLink, MapPin } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Villa } from "@/types/villa";

interface GuestTestimonialsSectionProps {
  villas: Villa[];
}

interface TestimonialItem {
  id: string;
  guestName: string;
  occasion: string;
  rating: number;
  quote: string;
  stayLabel: string;
}

const CURATED_TESTIMONIALS: TestimonialItem[] = [
  {
    id: "t1",
    guestName: "Aarav & Meera Kapoor",
    occasion: "Family Anniversary Retreat",
    rating: 5,
    quote:
      "Every morning overlooking the Aravallis felt deeply serene. Having a dedicated villa team and private pool all to ourselves made our family celebration unforgettable.",
    stayLabel: "Udaipur • Private Pool Stay",
  },
  {
    id: "t2",
    guestName: "Rohan Malhotra",
    occasion: "Group Weekend Getaway",
    rating: 5,
    quote:
      "Seamless concierge coordination from airport pickup to bespoke poolside dinners. The interiors balance modern comfort with Udaipur's warm heritage charm.",
    stayLabel: "Udaipur • Group Retreat",
  },
  {
    id: "t3",
    guestName: "Nandini Sharma",
    occasion: "Intimate Milestone Celebration",
    rating: 5,
    quote:
      "Spotless suites, warm personal hospitality, and absolute privacy. Watching the sunset by the pool terrace with artisanal chai was the highlight of our trip.",
    stayLabel: "Udaipur • Sanctuary Suite",
  },
  {
    id: "t4",
    guestName: "Vikramaditya Singh",
    occasion: "Executive Offsite & Retreat",
    rating: 5,
    quote:
      "Ideal setting for an uninterrupted leadership retreat. Spacious lawns, attentive caretakers, and tranquil lakeside proximity away from city crowds.",
    stayLabel: "Udaipur • Exclusive Estate",
  },
];

export function GuestTestimonialsSection({ villas }: GuestTestimonialsSectionProps) {
  return (
    <section
      id="reviews"
      className="py-12 sm:py-16 lg:py-20 bg-[#FCFBF9] dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF9] border-t border-[#E8E8E8] dark:border-[#383838] select-none scroll-mt-20"
    >
      <Container>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div className="space-y-2">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.25em] font-semibold text-[#EFA1AA] block">
              GUEST IMPRESSIONS
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#202020] dark:text-[#FCFBF9] tracking-tight leading-tight">
              Stories of Elegance &amp; Comfort
            </h2>
            <p className="text-xs sm:text-sm text-[#555555] dark:text-[#BDBDBD] font-light max-w-xl">
              Reflections from families, travellers, and celebration groups who made Daranga Villas their private home in Udaipur.
            </p>
          </div>
        </div>

        {/* Horizontal Scrollable Testimonials Strip */}
        <div className="flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          {CURATED_TESTIMONIALS.map((item, idx) => {
            const linkedVilla = villas.length > 0 ? villas[idx % villas.length] : null;
            const reviewsUrl =
              linkedVilla && typeof linkedVilla.reviewsUrl === "string" && /^https?:\/\//i.test(linkedVilla.reviewsUrl.trim())
                ? linkedVilla.reviewsUrl.trim()
                : "";

            return (
              <div
                key={item.id}
                className="flex-shrink-0 w-[85vw] sm:w-[360px] lg:w-[380px] snap-start p-6 rounded-[20px] bg-white dark:bg-[#171717] border border-[#E8E8E8] dark:border-[#383838] shadow-xs flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: item.rating }).map((_, sIdx) => (
                        <Star
                          key={sIdx}
                          className="w-3.5 h-3.5 fill-[#EFA1AA] text-[#EFA1AA]"
                        />
                      ))}
                    </div>
                    <Quote className="w-5 h-5 text-[#EFA1AA]/50" />
                  </div>

                  <p className="text-xs sm:text-sm text-[#333333] dark:text-[#E5E5E5] leading-relaxed font-normal">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E8E8E8] dark:border-[#383838] flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-serif text-sm font-semibold text-[#202020] dark:text-[#FCFBF9] truncate">
                      {item.guestName}
                    </div>
                    <div className="text-[11px] text-[#66635F] dark:text-[#BDBDBD] truncate">
                      {item.occasion}
                    </div>
                    <div className="text-[10px] text-[#888888] flex items-center gap-1 mt-1 truncate">
                      <MapPin className="w-2.5 h-2.5 text-[#EFA1AA] flex-shrink-0" />
                      <span className="truncate">
                        {linkedVilla ? linkedVilla.name : item.stayLabel}
                      </span>
                    </div>
                  </div>

                  {linkedVilla && (
                    reviewsUrl ? (
                      <a
                        href={reviewsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-full bg-[#F7F7F6] dark:bg-[#202020] hover:bg-[#202020] hover:text-white dark:hover:bg-white dark:hover:text-[#202020] border border-[#E8E8E8] dark:border-[#383838] text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 flex-shrink-0 transition-colors"
                      >
                        <span>Reviews</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (
                      <Link
                        href={`/villas/${linkedVilla.slug || linkedVilla.id}#villa-reviews`}
                        className="px-3 py-1.5 rounded-full bg-[#F7F7F6] dark:bg-[#202020] hover:bg-[#202020] hover:text-white dark:hover:bg-white dark:hover:text-[#202020] border border-[#E8E8E8] dark:border-[#383838] text-[10px] font-semibold uppercase tracking-wider flex-shrink-0 transition-colors"
                      >
                        View Villa
                      </Link>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
