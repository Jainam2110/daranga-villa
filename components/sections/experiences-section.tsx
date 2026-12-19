"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { Compass } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PrivateDiningModal } from "@/components/ui/private-dining-modal";

interface CuratedOccasion {
  id: string;
  pillLabel: string;
  title: string;
  subtitle: string;
  category: string;
  description: string;
  image: string;
  fallbackImage: string;
  highlight: string;
}

const OCCASIONS: CuratedOccasion[] = [
  {
    id: "pool-party",
    pillLabel: "Pool Party",
    title: "Pool Party & Sundowners",
    subtitle: "POOLSIDE CELEBRATIONS",
    category: "Pool Party",
    description: "Private infinity pool deck, music & poolside BBQ.",
    image: "/images/occasions/pool-party.jpg",
    fallbackImage: "/images/experiences/poolside-night.jpg",
    highlight: "Private Pool Deck",
  },
  {
    id: "honeymoon",
    pillLabel: "Honeymoon",
    title: "Honeymoon Escapes",
    subtitle: "ROMANTIC PRIVACY",
    category: "Honeymoon",
    description: "Secluded suites, mountain views & candlelit evenings.",
    image: "/images/occasions/honeymoon.jpg",
    fallbackImage: "/images/experiences/bedroom-suite.jpg",
    highlight: "Couple Sanctuary",
  },
  {
    id: "family-vacation",
    pillLabel: "Family Vacation",
    title: "Family Vacations",
    subtitle: "MULTI-GEN RETREATS",
    category: "Family Vacation",
    description: "Spacious estates, manicured lawns & 24/7 caretaker care.",
    image: "/images/occasions/family-vacation.jpg",
    fallbackImage: "/images/experiences/balcony-view.jpg",
    highlight: "Private Estates",
  },
  {
    id: "corporate-parties",
    pillLabel: "Corporate Parties",
    title: "Corporate Parties & Offsites",
    subtitle: "EXECUTIVE RETREATS",
    category: "Corporate",
    description: "Upscale poolside terraces, team mixers & curated hosting.",
    image: "/images/occasions/corporate-parties.jpg",
    fallbackImage: "/images/experiences/poolside-night.jpg",
    highlight: "Executive Hosting",
  },
  {
    id: "friends-get-together",
    pillLabel: "Friends Get-Together",
    title: "Friends Get-Together",
    subtitle: "REUNIONS & BONFIRES",
    category: "Friends",
    description: "Twilight courtyard firepits, acoustic nights & villa lounges.",
    image: "/images/occasions/friends-get-together.jpg",
    fallbackImage: "/images/experiences/poolside-night.jpg",
    highlight: "Bonfire & Lounge",
  },
  {
    id: "celebrations",
    pillLabel: "Birthdays & Events",
    title: "Birthdays & Celebrations",
    subtitle: "MILESTONE GATHERINGS",
    category: "Celebrations",
    description: "Twilight lawns & bespoke decor for special nights.",
    image: "/images/occasions/celebrations.jpg",
    fallbackImage: "/images/experiences/poolside-night.jpg",
    highlight: "Custom Decor",
  },
];

const AUTO_SLIDE_INTERVAL = 4500; // 4.5 seconds

export function ExperiencesSection() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [containerWidth, setContainerWidth] = useState(800);
  const [dragDeltaX, setDragDeltaX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});
  const [isDiningModalOpen, setIsDiningModalOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-detect hash in URL for direct Private Dining navigation
  useEffect(() => {
    const handleHashCheck = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash.includes("dining") || hash.includes("chef")) {
        setCurrentIndex(3); // Slide 3: Private Chef & Dining
      }
    };
    handleHashCheck();
    window.addEventListener("hashchange", handleHashCheck);
    return () => window.removeEventListener("hashchange", handleHashCheck);
  }, []);

  // Measure container width dynamically for pixel-perfect 3D radius calculation (radius = width / 2)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateDimensions = () => {
      if (el.offsetWidth > 0) {
        setContainerWidth(el.offsetWidth);
      }
    };

    updateDimensions();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateDimensions)
        : null;
    resizeObserver?.observe(el);

    window.addEventListener("resize", updateDimensions);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updateDimensions);
    };
  }, []);

  const totalSlides = OCCASIONS.length;

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => prev + 1);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => prev - 1);
  }, []);

  // Auto-slide effect
  useEffect(() => {
    if (isPaused) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      nextSlide();
    }, AUTO_SLIDE_INTERVAL);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [nextSlide, isPaused]);

  // Touch & mouse drag support for smooth real-time 3D slide on mobile & desktop
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeDirectionRef = useRef<"horizontal" | "vertical" | null>(null);
  const mouseStartXRef = useRef<number | null>(null);
  const latestDragDeltaRef = useRef(0);
  const didDragRef = useRef(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    swipeDirectionRef.current = null;
    latestDragDeltaRef.current = 0;
    didDragRef.current = false;
    setIsPaused(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;

    if (!swipeDirectionRef.current) {
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        swipeDirectionRef.current =
          Math.abs(dx) >= Math.abs(dy) ? "horizontal" : "vertical";
      }
    }

    if (swipeDirectionRef.current === "horizontal") {
      latestDragDeltaRef.current = dx;
      didDragRef.current = true;
      setIsDragging(true);
      setDragDeltaX(dx);
    }
  };

  const finishTouch = () => {
    const delta = latestDragDeltaRef.current;
    if (swipeDirectionRef.current === "horizontal") {
      const swipeThreshold = Math.min(35, containerWidth * 0.1);
      if (delta < -swipeThreshold) {
        nextSlide();
      } else if (delta > swipeThreshold) {
        prevSlide();
      }
    }
    touchStartRef.current = null;
    swipeDirectionRef.current = null;
    latestDragDeltaRef.current = 0;
    setIsDragging(false);
    setDragDeltaX(0);
    setIsPaused(false);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement)?.closest("a, button")) return;
    mouseStartXRef.current = e.clientX;
    latestDragDeltaRef.current = 0;
    didDragRef.current = false;
    setIsPaused(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (mouseStartXRef.current === null) return;
    const dx = e.clientX - mouseStartXRef.current;
    if (Math.abs(dx) > 4) {
      didDragRef.current = true;
      setIsDragging(true);
      latestDragDeltaRef.current = dx;
      setDragDeltaX(dx);
    }
  };

  const finishMouseDrag = () => {
    if (mouseStartXRef.current !== null) {
      const delta = latestDragDeltaRef.current;
      const swipeThreshold = Math.min(40, containerWidth * 0.1);
      if (delta < -swipeThreshold) {
        nextSlide();
      } else if (delta > swipeThreshold) {
        prevSlide();
      }
    }
    mouseStartXRef.current = null;
    latestDragDeltaRef.current = 0;
    setIsDragging(false);
    setDragDeltaX(0);
  };

  const activeIndex = ((currentIndex % totalSlides) + totalSlides) % totalSlides;
  const faceStepAngle = 360 / totalSlides;
  const radius = Math.round(
    containerWidth / 2 / Math.tan(Math.PI / totalSlides)
  );
  const dragAngleOffset =
    containerWidth > 0 ? (dragDeltaX / containerWidth) * faceStepAngle : 0;
  const cubeRotationAngle = currentIndex * -faceStepAngle + dragAngleOffset;

  return (
    <section
      id="experiences"
      className="py-12 sm:py-16 lg:py-20 bg-white dark:bg-[#171717] text-[#202020] dark:text-[#FCFBF9] overflow-hidden border-t border-[#E8E8E8] dark:border-[#383838] scroll-mt-20"
    >
      <Container>
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-7 sm:mb-9 select-none">
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#202020] dark:text-[#FCFBF9] tracking-tight">
            Villas for Every Occasion
          </h2>
        </div>

        {/* 3D Cube Carousel Container */}
        <div
          ref={containerRef}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => {
            finishMouseDrag();
            setIsPaused(false);
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={() => {
            finishMouseDrag();
            setIsPaused(false);
          }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={finishTouch}
          onTouchCancel={finishTouch}
          className="relative max-w-4xl mx-auto h-[460px] sm:h-[440px] md:h-[400px] select-none cursor-grab active:cursor-grabbing"
          style={{
            perspective: "1400px",
            touchAction: "pan-y",
          }}
        >
          {/* 3D Rotating Prism/Cube Body */}
          <div
            className="w-full h-full relative"
            style={{
              transformStyle: "preserve-3d",
              transform: `translateZ(-${radius}px) rotateY(${cubeRotationAngle}deg)`,
              transition: isDragging
                ? "none"
                : "transform 0.8s cubic-bezier(0.2, 0.9, 0.3, 1)",
            }}
          >
            {OCCASIONS.map((exp, idx) => {
              const faceAngle = idx * faceStepAngle;
              const isFrontFace = idx === activeIndex;
              const imageSrc = failedImageIds[exp.id] ? exp.fallbackImage : exp.image;

              return (
                <div
                  key={exp.id}
                  className={`absolute inset-0 w-full h-full rounded-2xl overflow-hidden bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] shadow-lg ${
                    isFrontFace ? "pointer-events-auto" : "pointer-events-none"
                  }`}
                  style={{
                    transform: `rotateY(${faceAngle}deg) translateZ(${radius}px)`,
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                  }}
                >
                  {/* Split Card: Image on Left / Top + Clean Minimal Details on Right */}
                  <div className="flex flex-col md:grid md:grid-cols-12 h-full">
                    {/* Visual Media Column */}
                    <div className="relative h-[225px] sm:h-[240px] md:h-full md:col-span-7 w-full bg-[#171717] overflow-hidden group flex-shrink-0">
                      <Image
                        src={imageSrc}
                        alt={exp.title}
                        fill
                        unoptimized
                        sizes="(max-width: 768px) 100vw, 58vw"
                        onError={() =>
                          setFailedImageIds((prev) =>
                            prev[exp.id] ? prev : { ...prev, [exp.id]: true }
                          )
                        }
                        className="object-cover object-center transition-transform duration-1000 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-black/25" />

                      {/* Badge on Photo */}
                      <div className="absolute top-4 left-4 z-10">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white text-[10px] uppercase font-semibold tracking-wider">
                          <Compass className="w-3 h-3 text-[#EFA1AA]" />
                          {exp.category}
                        </span>
                      </div>
                    </div>

                    {/* Editorial Content Column */}
                    <div className="flex-1 min-h-0 md:col-span-5 p-4 sm:p-7 flex flex-col justify-between bg-white dark:bg-[#202020]">
                      <div className="space-y-1.5 sm:space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#EFA1AA] block">
                          {exp.subtitle}
                        </span>

                        <h3 className="font-serif text-xl sm:text-3xl font-normal text-[#202020] dark:text-[#FCFBF9] leading-tight tracking-tight">
                          {exp.title}
                        </h3>

                        <p className="text-[#555555] dark:text-[#BDBDBD] text-xs sm:text-sm font-normal leading-relaxed">
                          {exp.description}
                        </p>
                      </div>

                      {/* Highlight & Action CTA */}
                      <div className="pt-3 sm:pt-4 border-t border-[#E8E8E8] dark:border-[#383838] flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-[#777777] truncate">
                          {exp.highlight}
                        </span>

                        <Link
                          href="/villas"
                          onClick={(e) => {
                            if (didDragRef.current) {
                              e.preventDefault();
                              didDragRef.current = false;
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-[#202020] dark:bg-[#FCFBF9] text-white dark:text-[#202020] hover:bg-[#171717] dark:hover:bg-white text-xs font-semibold tracking-wider uppercase transition-all duration-200 cursor-pointer shadow-xs hover:scale-105 active:scale-95 flex-shrink-0"
                        >
                          Explore &rarr;
                        </Link>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic lighting depth overlay for realism */}
                  <div
                    className={`absolute inset-0 pointer-events-none transition-opacity duration-700 ${
                      isFrontFace ? "opacity-0" : "opacity-40 bg-black"
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </Container>

      {/* Private In-Villa Dining & Chef Modal */}
      <PrivateDiningModal
        isOpen={isDiningModalOpen}
        onClose={() => setIsDiningModalOpen(false)}
      />
    </section>
  );
}
