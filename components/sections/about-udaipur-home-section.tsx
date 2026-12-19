"use client";

import React, { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/container";

const UDAIPUR_SPOTLIGHTS = [
  {
    id: "lake-pichola",
    label: "Lake Pichola",
    image:
      "https://images.unsplash.com/photo-1699949958644-64499c608946?auto=format&fit=crop&w=1200&q=85",
  },
  {
    id: "city-palace",
    label: "City Palace",
    image:
      "https://images.unsplash.com/photo-1615836245337-f5b9b2303f10?auto=format&fit=crop&w=1200&q=85",
  },
  {
    id: "monsoon-palace",
    label: "Monsoon Palace",
    image:
      "https://images.unsplash.com/photo-1723118580337-8ba9d8f58820?auto=format&fit=crop&w=1200&q=85",
  },
  {
    id: "royal-sunset",
    label: "Aravalli Sunsets",
    image:
      "https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1200&q=85",
  },
];

export function AboutUdaipurHomeSection() {
  const sliderRef = useRef<HTMLDivElement>(null);

  const handleSlide = (direction: "prev" | "next") => {
    const el = sliderRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.72, 260);
    el.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  };

  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-[#FCFBF9] dark:bg-[#171717] border-t border-[#E8E8E8] dark:border-[#383838] transition-colors duration-200">
      <Container>
        {/* Centered Dual-Tone Heading */}
        <h2 className="text-center font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight mb-7 sm:mb-9 select-none">
          <span className="text-[#202020] dark:text-white">About </span>
          <span className="text-[#C89D7C] dark:text-[#EFA1AA]">Udaipur</span>
        </h2>

        {/* Clean Horizontal Peek Cards (Minimal Text) */}
        <div
          ref={sliderRef}
          className="flex gap-3.5 sm:gap-5 overflow-x-auto snap-x snap-mandatory scrollbar-none scroll-touch-pan"
        >
          {UDAIPUR_SPOTLIGHTS.map((item) => (
            <Link
              key={item.id}
              href="/about-udaipur"
              className="group relative w-[72%] sm:w-[42%] lg:w-[23.8%] flex-shrink-0 aspect-square snap-start overflow-hidden rounded-xl bg-[#EAE6E1] dark:bg-[#202020] cursor-pointer"
            >
              <Image
                src={item.image}
                alt={item.label}
                fill
                unoptimized
                sizes="(max-width: 640px) 72vw, (max-width: 1024px) 42vw, 24vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <span className="absolute bottom-3 left-3.5 font-serif text-base sm:text-lg text-white font-normal tracking-tight">
                {item.label}
              </span>
            </Link>
          ))}
        </div>

        {/* Centered Bottom Navigation: <-  Explore Udaipur  -> */}
        <div className="mt-6 sm:mt-8 flex items-center justify-center gap-7 sm:gap-9 select-none">
          <button
            type="button"
            onClick={() => handleSlide("prev")}
            aria-label="Previous Udaipur highlight"
            className="p-2 text-[#202020] dark:text-white hover:text-[#C89D7C] dark:hover:text-[#EFA1AA] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[1.75]" />
          </button>

          <Link
            href="/about-udaipur"
            className="text-sm font-medium text-[#202020] dark:text-white hover:text-[#C89D7C] dark:hover:text-[#EFA1AA] transition-colors"
          >
            Explore Udaipur
          </Link>

          <button
            type="button"
            onClick={() => handleSlide("next")}
            aria-label="Next Udaipur highlight"
            className="p-2 text-[#202020] dark:text-white hover:text-[#C89D7C] dark:hover:text-[#EFA1AA] transition-colors cursor-pointer"
          >
            <ArrowRight className="w-5 h-5 stroke-[1.75]" />
          </button>
        </div>
      </Container>
    </section>
  );
}
