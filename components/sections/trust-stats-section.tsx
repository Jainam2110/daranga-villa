"use client";

import React, { useEffect, useRef, useState } from "react";
import { Container } from "@/components/ui/container";
import { Home, Star, ShieldCheck } from "lucide-react";
import { Villa } from "@/types/villa";

interface TrustStatsSectionProps {
  villas: Villa[];
}

export function TrustStatsSection({ villas }: TrustStatsSectionProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [hasAnimated, setHasAnimated] = useState(false);

  const villaCount = Math.max(villas.length, 1);
  const ratings = villas
    .map((v) => (typeof v.rating === "number" ? v.rating : 4.95))
    .filter((r) => r > 0);
  const avgRating =
    ratings.length > 0
      ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2))
      : 4.95;

  const [displayVillaCount, setDisplayVillaCount] = useState(0);
  const [displayRating, setDisplayRating] = useState(0);
  const [displayPrivacy, setDisplayPrivacy] = useState(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || hasAnimated) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setHasAnimated(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasAnimated]);

  useEffect(() => {
    if (!hasAnimated) return;

    const duration = 900;
    const start = performance.now();
    let frameId: number;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);

      setDisplayVillaCount(Math.max(1, Math.round(villaCount * eased)));
      setDisplayRating(Number((avgRating * eased).toFixed(2)));
      setDisplayPrivacy(Math.round(100 * eased));

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [hasAnimated, villaCount, avgRating]);

  const stats = [
    {
      id: "villas",
      icon: Home,
      value: `${displayVillaCount}+`,
      label: "Luxury Villas",
      desktopLabel: "Handpicked Luxury Villas",
      sublabel: "Curated private estates across Udaipur",
    },
    {
      id: "rating",
      icon: Star,
      value: `${displayRating.toFixed(2)} / 5`,
      label: "Guest Rating",
      desktopLabel: "Rated for Excellence",
      sublabel: "Verified stay impressions & hospitality",
    },
    {
      id: "privacy",
      icon: ShieldCheck,
      value: `${displayPrivacy}%`,
      label: "Private Stays",
      desktopLabel: "Private Sanctuary Stays",
      sublabel: "Direct concierge & 24/7 butler service",
    },
  ];

  return (
    <section
      ref={sectionRef}
      className="py-6 sm:py-10 bg-[#FCFBF9] dark:bg-[#171717] select-none transition-colors duration-200"
    >
      <Container>
        <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#4D1F31] via-[#662B41] to-[#3B1726] border border-[#EFA1AA]/25 shadow-lg px-2 py-5 sm:px-8 sm:py-7">
          <div className="grid grid-cols-3 divide-x divide-[#F6C7CA]/15">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.id}
                  className="flex flex-col md:flex-row items-center justify-center gap-2 md:gap-4 px-1.5 sm:px-4 text-center md:text-left"
                >
                  <Icon
                    className="w-7 h-7 sm:w-9 sm:h-9 lg:w-11 lg:h-11 text-[#F6C7CA] stroke-[1.4] flex-shrink-0"
                    aria-hidden="true"
                  />

                  <div className="min-w-0">
                    <div className="font-serif text-xl sm:text-3xl lg:text-4xl font-normal text-[#FBE9DC] tracking-tight whitespace-nowrap tabular-nums leading-none">
                      {stat.value}
                    </div>
                    <div className="text-[10.5px] sm:text-xs lg:text-sm font-medium text-[#F6C7CA]/90 mt-1.5 leading-tight">
                      <span className="sm:hidden">{stat.label}</span>
                      <span className="hidden sm:inline">{stat.desktopLabel}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
