"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Play,
  X,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ArrowRight,
  Pause,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Container } from "@/components/ui/container";
import { Villa, VillaImageCategory } from "@/types/villa";
import {
  getVillaImagesWithMetadata,
  getPrimaryVillaImageUrl,
  formatCategoryLabel,
} from "@/lib/utils/image";
import { getVillaAddress } from "@/lib/utils/villa-location";

interface VillaStoriesSectionProps {
  villas: Villa[];
  onSelectVilla?: (villaId: string) => void;
}

interface StorySlide {
  type: "video" | "image";
  url: string;
  category?: VillaImageCategory;
  label?: string;
}

const BLACK_ROSE_STORY_VIDEOS = [
  "/videos/black-rose-story.mp4",
  "/videos/black-rose-story-2.mp4",
];

const MAGNIFICA_STORY_VIDEOS = [
  "/videos/magnifica-story-1.mp4",
  "/videos/magnifica-story-2.mp4",
];

function isBlackRoseVilla(villa: Villa): boolean {
  const identifier = `${villa.name || ""} ${villa.slug || ""}`.toLowerCase();
  return (
    identifier.includes("black rose") ||
    identifier.includes("black-rose") ||
    identifier.includes("black_rose") ||
    identifier.includes("blackrose")
  );
}

function isMagnificaVilla(villa: Villa): boolean {
  const identifier = `${villa.name || ""} ${villa.slug || ""}`.toLowerCase();
  return identifier.includes("magnifica");
}

function getVillaStorySlides(villa: Villa): StorySlide[] {
  const imageSlides: StorySlide[] = getVillaImagesWithMetadata(
    villa.images,
    villa.imageUrl
  ).map((img) => ({
    type: "image",
    url: img.url,
    category: img.category,
    label: img.label,
  }));

  if (isBlackRoseVilla(villa)) {
    const introVideos: StorySlide[] = BLACK_ROSE_STORY_VIDEOS.map((url, idx) => ({
      type: "video",
      url,
      label:
        idx === 0
          ? "Black Rose Villa • Visual Tour"
          : "Black Rose Villa • Complete Estate Reel",
    }));
    return [...introVideos, ...imageSlides].slice(0, 8);
  }

  if (isMagnificaVilla(villa)) {
    const introVideos: StorySlide[] = MAGNIFICA_STORY_VIDEOS.map((url, idx) => ({
      type: "video",
      url,
      label:
        idx === 0
          ? "Magnifica Villa • Visual Tour"
          : "Magnifica Villa • Pool & Interiors",
    }));
    return [...introVideos, ...imageSlides].slice(0, 8);
  }

  return imageSlides.slice(0, 8);
}

export function VillaStoriesSection({ villas, onSelectVilla }: VillaStoriesSectionProps) {
  const [activeVillaIdx, setActiveVillaIdx] = useState<number | null>(null);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeVilla = activeVillaIdx !== null ? villas[activeVillaIdx] : null;
  const activeSlides = activeVilla ? getVillaStorySlides(activeVilla) : [];
  const currentSlide = activeSlides[activeSlideIdx];

  const closeStory = useCallback(() => {
    setActiveVillaIdx(null);
    setActiveSlideIdx(0);
    setIsPaused(false);
    setVideoProgress(0);
  }, []);

  const openStory = (villaIndex: number) => {
    setActiveVillaIdx(villaIndex);
    setActiveSlideIdx(0);
    setIsPaused(false);
    setVideoProgress(0);
  };

  const handleNextSlide = useCallback(() => {
    if (activeVillaIdx === null) return;
    setVideoProgress(0);
    if (activeSlideIdx < activeSlides.length - 1) {
      setActiveSlideIdx((prev) => prev + 1);
    } else if (activeVillaIdx < villas.length - 1) {
      setActiveVillaIdx((prev) => (prev !== null ? prev + 1 : 0));
      setActiveSlideIdx(0);
    } else {
      closeStory();
    }
  }, [activeVillaIdx, activeSlideIdx, activeSlides.length, villas.length, closeStory]);

  const handlePrevSlide = useCallback(() => {
    if (activeVillaIdx === null) return;
    setVideoProgress(0);
    if (activeSlideIdx > 0) {
      setActiveSlideIdx((prev) => prev - 1);
    } else if (activeVillaIdx > 0) {
      const prevVilla = villas[activeVillaIdx - 1];
      const prevSlides = getVillaStorySlides(prevVilla);
      setActiveVillaIdx(activeVillaIdx - 1);
      setActiveSlideIdx(Math.max(0, prevSlides.length - 1));
    }
  }, [activeVillaIdx, activeSlideIdx, villas]);

  // Auto-advance every 4 seconds for image slides; video slides advance via onEnded
  useEffect(() => {
    if (activeVillaIdx === null || isPaused || currentSlide?.type === "video") return;
    const timer = setTimeout(() => {
      handleNextSlide();
    }, 4000);
    return () => clearTimeout(timer);
  }, [activeVillaIdx, activeSlideIdx, isPaused, currentSlide?.type, handleNextSlide]);

  // Sync HTML5 video play/pause and mute state
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || currentSlide?.type !== "video") return;
    videoEl.muted = isMuted;
    if (isPaused) {
      videoEl.pause();
    } else {
      videoEl.play().catch(() => {
        // Fallback if unmuted autoplay is blocked by browser policy
        if (!videoEl.muted) {
          videoEl.muted = true;
          setIsMuted(true);
          videoEl.play().catch(() => {});
        }
      });
    }
  }, [isPaused, isMuted, currentSlide?.type, currentSlide?.url, activeVillaIdx, activeSlideIdx]);

  // Keyboard navigation & body scroll lock
  useEffect(() => {
    if (activeVillaIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeStory();
      if (e.key === "ArrowRight") handleNextSlide();
      if (e.key === "ArrowLeft") handlePrevSlide();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [activeVillaIdx, closeStory, handleNextSlide, handlePrevSlide]);

  // Touch swipe inside story viewer
  const touchStartX = useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 45) {
      if (diff > 0) handleNextSlide();
      else handlePrevSlide();
    }
    touchStartX.current = null;
  };

  if (!villas || villas.length === 0) return null;

  return (
    <section className="pt-7 pb-3 sm:pt-9 sm:pb-4 bg-white dark:bg-[#171717] text-[#202020] dark:text-white select-none">
      <Container>
        {/* Header */}
        <div className="flex items-end justify-between gap-4 mb-3.5 sm:mb-4 px-1">
          <div>
            <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-[#EFA1AA] block mb-0.5">
              QUICK TOUR
            </span>
            <h2 className="font-serif text-xl sm:text-2xl md:text-3xl font-normal text-[#202020] dark:text-white tracking-tight">
              Villa Stories
            </h2>
          </div>
          <p className="text-[11px] sm:text-xs text-[#66635F] dark:text-[#BDBDBD] font-light whitespace-nowrap">
            <span className="sm:hidden">Tap to tour</span>
            <span className="hidden sm:inline">Tap a villa to take a quick visual tour</span>
          </p>
        </div>

        {/* Story Ring Strip */}
        <div className="flex items-start gap-3.5 sm:gap-5 overflow-x-auto scrollbar-none pb-2 -mx-4 px-4 sm:mx-0 sm:px-1">
          {villas.map((villa, idx) => {
            const cover =
              villa.images && villa.images.length > 0
                ? getPrimaryVillaImageUrl(villa.images)
                : villa.imageUrl || getPrimaryVillaImageUrl(villa.images);
            return (
              <button
                key={villa.id || villa._id || idx}
                type="button"
                onClick={() => openStory(idx)}
                className="group flex flex-col items-center gap-2 flex-shrink-0 w-[82px] sm:w-[94px] cursor-pointer focus:outline-none"
                aria-label={`Open visual story tour for ${villa.name}`}
              >
                {/* Gradient Story Ring */}
                <div className="relative p-[2.5px] rounded-full bg-gradient-to-tr from-[#EFA1AA] via-[#F6D2B8] to-[#C89B4A] shadow-sm group-hover:scale-105 group-active:scale-95 transition-transform duration-200">
                  <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-white dark:border-[#171717] bg-[#202020]">
                    <Image
                      src={cover}
                      alt={villa.name}
                      fill
                      sizes="88px"
                      className="object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                      <span className="w-6 h-6 rounded-full bg-black/55 backdrop-blur-xs border border-white/40 flex items-center justify-center text-white opacity-90 group-hover:opacity-100">
                        <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-center w-full">
                  <p className="text-[11px] sm:text-xs font-medium text-[#202020] dark:text-[#FCFBF9] truncate group-hover:text-[#A84A5B] dark:group-hover:text-[#EFA1AA] transition-colors">
                    {villa.name}
                  </p>
                  <p className="text-[10px] text-[#777777] dark:text-[#999999] truncate">
                    {villa.bedrooms || 3} BHK
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Container>

      {/* Interactive Story Reel Modal */}
      {activeVilla && activeSlides.length > 0 && currentSlide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeVilla.name} Visual Story Tour`}
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
          onClick={closeStory}
        >
          {/* Desktop Prev Villa Button */}
          {activeVillaIdx !== null && activeVillaIdx > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveVillaIdx(activeVillaIdx - 1);
                setActiveSlideIdx(0);
                setVideoProgress(0);
              }}
              aria-label="Previous villa story"
              className="hidden md:flex items-center justify-center w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 mr-4 cursor-pointer transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {/* Story Frame */}
          <div
            className="relative w-full h-full sm:h-[86vh] sm:max-w-[430px] sm:rounded-[28px] overflow-hidden bg-[#171717] shadow-2xl border-0 sm:border sm:border-white/15 flex flex-col justify-between select-none"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {/* Background Current Slide (Video or Photo) */}
            <div className="absolute inset-0 bg-black">
              {currentSlide.type === "video" ? (
                <video
                  ref={videoRef}
                  key={currentSlide.url}
                  src={currentSlide.url}
                  autoPlay
                  playsInline
                  muted={isMuted}
                  preload="auto"
                  onTimeUpdate={(e) => {
                    const el = e.currentTarget;
                    if (el.duration > 0) {
                      setVideoProgress(Math.min(100, (el.currentTime / el.duration) * 100));
                    }
                  }}
                  onEnded={handleNextSlide}
                  className="w-full h-full object-cover animate-in fade-in duration-300"
                />
              ) : (
                <Image
                  key={currentSlide.url}
                  src={currentSlide.url || getPrimaryVillaImageUrl(activeVilla.images)}
                  alt={currentSlide.label || activeVilla.name}
                  fill
                  sizes="(max-width: 640px) 100vw, 430px"
                  className="object-cover animate-in fade-in duration-300"
                  priority
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/85 pointer-events-none" />
            </div>

            {/* Tap Zones for Prev / Pause / Next Slide */}
            <div className="absolute inset-0 z-10 flex">
              <button
                type="button"
                onClick={handlePrevSlide}
                aria-label="Previous slide"
                className="w-1/3 h-full cursor-pointer focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? "Resume story" : "Pause story"}
                className="w-1/3 h-full cursor-pointer focus:outline-none"
              />
              <button
                type="button"
                onClick={handleNextSlide}
                aria-label="Next slide"
                className="w-1/3 h-full cursor-pointer focus:outline-none"
              />
            </div>

            {/* Top Progress Bars & Header */}
            <div className="relative z-20 p-4 pt-5 space-y-3 pointer-events-none">
              {/* Progress Segments */}
              <div className="flex items-center gap-1.5">
                {activeSlides.map((slide, sIdx) => {
                  const isActive = sIdx === activeSlideIdx;
                  const widthPercent =
                    sIdx < activeSlideIdx
                      ? 100
                      : isActive
                      ? slide.type === "video"
                        ? Math.max(4, videoProgress)
                        : 100
                      : 0;
                  return (
                    <div
                      key={sIdx}
                      className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden"
                    >
                      <div
                        className={`h-full rounded-full ${
                          isActive ? "bg-[#EFA1AA]" : "bg-white"
                        } ${slide.type === "video" && isActive ? "transition-[width] duration-150" : "transition-all duration-300"}`}
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Villa Meta + Sound / Pause / Close */}
              <div className="flex items-center justify-between gap-2 pointer-events-auto">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-9 h-9 rounded-full overflow-hidden border border-white/50 flex-shrink-0">
                    <Image
                      src={
                        activeVilla.images && activeVilla.images.length > 0
                          ? getPrimaryVillaImageUrl(activeVilla.images)
                          : activeVilla.imageUrl || getPrimaryVillaImageUrl(activeVilla.images)
                      }
                      alt={activeVilla.name}
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-serif font-semibold text-white truncate">
                      {activeVilla.name}
                    </div>
                    <div className="text-[10px] text-white/80 flex items-center gap-1 truncate">
                      <MapPin className="w-2.5 h-2.5 text-[#EFA1AA] flex-shrink-0" />
                      <span className="truncate">
                        {getVillaAddress(activeVilla.location, "Udaipur, Rajasthan")}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {currentSlide.type === "video" && (
                    <button
                      type="button"
                      onClick={() => setIsMuted((m) => !m)}
                      className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center border border-white/20 cursor-pointer"
                      aria-label={isMuted ? "Unmute video" : "Mute video"}
                    >
                      {isMuted ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsPaused((p) => !p)}
                    className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center border border-white/20 cursor-pointer"
                    aria-label={isPaused ? "Play" : "Pause"}
                  >
                    {isPaused ? (
                      <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                    ) : (
                      <Pause className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={closeStory}
                    className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center border border-white/20 cursor-pointer"
                    aria-label="Close story viewer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Caption + Explore Villa CTA */}
            <div className="relative z-20 p-5 pb-7 space-y-3.5 pointer-events-auto">
              <div className="flex items-end justify-between gap-3">
                <div className="space-y-1">
                  {(currentSlide.type === "video" || currentSlide.category) && (
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] font-semibold uppercase tracking-wider text-[#F6C7CA]">
                      {currentSlide.type === "video"
                        ? "Video Tour"
                        : currentSlide.category
                        ? formatCategoryLabel(currentSlide.category)
                        : ""}
                    </span>
                  )}
                  <p className="text-xs sm:text-sm font-medium text-white">
                    {currentSlide.label ||
                      `${activeVilla.bedrooms || 3} BHK Private Sanctuary • Up to ${activeVilla.maxGuests || 6} Guests`}
                  </p>
                </div>

                <div className="text-right flex-shrink-0">
                  <div className="text-lg font-sans font-bold text-white">
                    ₹{activeVilla.pricePerNight.toLocaleString("en-IN")}
                  </div>
                  <div className="text-[10px] text-white/70">per night</div>
                </div>
              </div>

              <Link
                href={`/villas/${activeVilla.slug || activeVilla.id}`}
                onClick={() => {
                  onSelectVilla?.(activeVilla.id);
                  closeStory();
                }}
                className="w-full py-3 px-5 rounded-full bg-white hover:bg-[#FCFBF9] text-[#202020] text-xs font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 shadow-lg transition-transform hover:scale-[1.02] active:scale-95"
              >
                <span>Explore &amp; Check Dates</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Desktop Next Villa Button */}
          {activeVillaIdx !== null && activeVillaIdx < villas.length - 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveVillaIdx(activeVillaIdx + 1);
                setActiveSlideIdx(0);
                setVideoProgress(0);
              }}
              aria-label="Next villa story"
              className="hidden md:flex items-center justify-center w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 ml-4 cursor-pointer transition-all"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
