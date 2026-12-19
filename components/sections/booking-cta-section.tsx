"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Sparkles, ArrowRight, MessageCircle } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ConnectUsModal } from "@/components/ui/connect-us-modal";

interface BookingCtaSectionProps {
  onCheckAvailabilityClick?: () => void;
}

export function BookingCtaSection({
  onCheckAvailabilityClick,
}: BookingCtaSectionProps) {
  const [isConciergeModalOpen, setIsConciergeModalOpen] = useState(false);

  return (
    <section className="relative py-14 sm:py-18 lg:py-22 bg-white dark:bg-[#171717] text-[#202020] dark:text-white overflow-hidden border-t border-[#E8E8E8] dark:border-[#383838]">
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/villas/WhatsApp Image 2026-10-05 at 12.10.38.jpeg"
          alt="Daranga Villa Escape"
          fill
          sizes="100vw"
          className="object-cover object-center opacity-15 scale-100"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/85 to-white/60 dark:from-[#171717] dark:via-[#171717]/85 dark:to-[#171717]/60" />
      </div>

      <Container className="relative z-10 text-center">
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EFA1AA]/15 border border-[#EFA1AA]/35 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#202020] dark:text-[#FCFBF9]">
            <Sparkles className="w-3 h-3 text-[#EFA1AA]" />
            <span>READY WHEN YOU ARE</span>
          </div>

          <h2 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal text-[#202020] dark:text-white leading-[1.1]">
            Let&rsquo;s Escape<span className="text-[#EFA1AA]">.</span>
          </h2>

          <p className="text-[#555555] dark:text-[#BDBDBD] text-sm sm:text-base font-light leading-relaxed max-w-xl mx-auto">
            Tell us your dates &mdash; our Udaipur villa concierge plans your private pool sanctuary, in-villa dining, and celebrations.
          </p>

          <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setIsConciergeModalOpen(true)}
              className="px-7 py-3.5 bg-[#202020] hover:bg-[#171717] text-white dark:bg-white dark:text-[#202020] dark:hover:bg-stone-200 text-xs uppercase tracking-[0.18em] font-semibold transition-all duration-300 shadow-sm rounded-full hover:scale-105 active:scale-95 cursor-pointer inline-flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4 text-[#EFA1AA]" />
              <span>Plan My Escape</span>
            </button>

            {onCheckAvailabilityClick ? (
              <button
                type="button"
                onClick={onCheckAvailabilityClick}
                className="px-7 py-3.5 border border-[#DCDCDC] dark:border-[#383838] bg-white/90 dark:bg-[#202020]/90 hover:border-[#202020] dark:hover:border-white text-[#202020] dark:text-white text-xs uppercase tracking-[0.18em] font-semibold transition-all duration-300 shadow-xs rounded-full hover:scale-105 active:scale-95 cursor-pointer inline-flex items-center gap-2"
              >
                <span>Explore Villas</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <Link
                href="/villas"
                className="px-7 py-3.5 border border-[#DCDCDC] dark:border-[#383838] bg-white/90 dark:bg-[#202020]/90 hover:border-[#202020] dark:hover:border-white text-[#202020] dark:text-white text-xs uppercase tracking-[0.18em] font-semibold transition-all duration-300 shadow-xs rounded-full hover:scale-105 active:scale-95 cursor-pointer inline-flex items-center gap-2"
              >
                <span>Explore Villas</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </Container>

      <ConnectUsModal
        isOpen={isConciergeModalOpen}
        onClose={() => setIsConciergeModalOpen(false)}
      />
    </section>
  );
}
