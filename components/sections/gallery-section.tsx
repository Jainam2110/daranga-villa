"use client";

import React, { useState, useMemo, useRef } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Lightbox } from "@/components/ui/lightbox";
import { Villa } from "@/types/villa";
import type { GalleryPhotoData } from "@/types/gallery";

interface GallerySectionProps {
  villas?: Villa[];
  customPhotos?: GalleryPhotoData[];
}

interface DisplayPhoto {
  id: string;
  url: string;
  title: string;
}

const DEFAULT_GALLERY_IMAGES: DisplayPhoto[] = [
  {
    id: "default-1",
    url: "/images/hero/heroimg.webp",
    title: "The Grand Sanctuary Estate",
  },
  {
    id: "default-2",
    url: "/images/occasions/pool-party.jpg",
    title: "Private Infinity Pool Deck",
  },
  {
    id: "default-3",
    url: "/images/occasions/honeymoon.jpg",
    title: "Aravalli Sunset Suites",
  },
  {
    id: "default-4",
    url: "/images/occasions/celebrations.jpg",
    title: "Twilight Garden Dining",
  },
  {
    id: "default-5",
    url: "/images/occasions/family-vacation.jpg",
    title: "Manicured Villa Lawns",
  },
];

export function GallerySection({
  villas = [],
  customPhotos = [],
}: GallerySectionProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [viewAllModalOpen, setViewAllModalOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const sliderRef = useRef<HTMLDivElement>(null);

  const photos: DisplayPhoto[] = useMemo(() => {
    if (customPhotos.length > 0) {
      return customPhotos.map((p) => ({
        id: p.id,
        url: p.url,
        title: p.title || "Daranga Villas",
      }));
    }

    const villaImages: DisplayPhoto[] = [];
    const seenUrls = new Set<string>();

    for (const v of villas) {
      if (villaImages.length >= 5) break;
      if (!Array.isArray(v.images)) continue;
      for (const img of v.images) {
        const url =
          typeof img === "string"
            ? img
            : img && typeof img === "object" && "url" in img
            ? (img as { url: string }).url
            : "";
        if (url && url.startsWith("http") && !seenUrls.has(url)) {
          seenUrls.add(url);
          villaImages.push({
            id: `${v._id || v.id || "villa"}-gallery`,
            url,
            title: v.name || "Daranga Sanctuary",
          });
          break;
        }
      }
    }

    return villaImages.length > 0 ? villaImages : DEFAULT_GALLERY_IMAGES;
  }, [customPhotos, villas]);

  const lightboxUrls = useMemo(() => photos.map((p) => p.url), [photos]);

  const handleSlide = (direction: "prev" | "next") => {
    const el = sliderRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.72, 260);
    el.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  };

  const handleOpenLightbox = (index: number) => {
    setCurrentIndex(index);
    setLightboxOpen(true);
  };

  return (
    <section
      id="gallery"
      className="py-12 sm:py-16 lg:py-20 bg-[#FCFBF9] dark:bg-[#171717] text-[#202020] dark:text-white border-t border-[#E8E8E8] dark:border-[#383838] scroll-mt-20"
    >
      <Container>
        {/* Centered Dual-Tone Heading (Oru Gallery Style) */}
        <h2 className="text-center font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight mb-7 sm:mb-9 select-none">
          <span className="text-[#202020] dark:text-white">Daranga </span>
          <span className="text-[#C89D7C] dark:text-[#EFA1AA]">Gallery</span>
        </h2>

        {/* Clean Horizontal Peek Slider */}
        <div
          ref={sliderRef}
          className="flex gap-3.5 sm:gap-5 overflow-x-auto snap-x snap-mandatory scrollbar-none scroll-touch-pan"
        >
          {photos.map((photo, idx) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => handleOpenLightbox(idx)}
              className="group relative w-[72%] sm:w-[42%] lg:w-[30%] flex-shrink-0 aspect-square snap-start overflow-hidden rounded-xl bg-[#EAE6E1] dark:bg-[#202020] cursor-pointer focus:outline-none"
            >
              <Image
                src={photo.url}
                alt={photo.title || `Daranga Gallery Photo ${idx + 1}`}
                fill
                unoptimized
                sizes="(max-width: 640px) 72vw, (max-width: 1024px) 42vw, 30vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
            </button>
          ))}
        </div>

        {/* Minimalist Bottom Navigation: <-  View All  -> */}
        <div className="mt-6 sm:mt-8 flex items-center justify-center gap-7 sm:gap-9 select-none">
          <button
            type="button"
            onClick={() => handleSlide("prev")}
            aria-label="Previous gallery photos"
            className="p-2 text-[#202020] dark:text-white hover:text-[#C89D7C] dark:hover:text-[#EFA1AA] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[1.75]" />
          </button>

          <button
            type="button"
            onClick={() => setViewAllModalOpen(true)}
            className="text-sm font-medium text-[#202020] dark:text-white hover:text-[#C89D7C] dark:hover:text-[#EFA1AA] transition-colors cursor-pointer"
          >
            View All
          </button>

          <button
            type="button"
            onClick={() => handleSlide("next")}
            aria-label="Next gallery photos"
            className="p-2 text-[#202020] dark:text-white hover:text-[#C89D7C] dark:hover:text-[#EFA1AA] transition-colors cursor-pointer"
          >
            <ArrowRight className="w-5 h-5 stroke-[1.75]" />
          </button>
        </div>
      </Container>

      {/* View All Gallery Modal */}
      {viewAllModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Daranga Gallery"
          onClick={() => setViewAllModalOpen(false)}
          className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[86vh] rounded-2xl bg-[#FCFBF9] dark:bg-[#171717] border border-[#E8E8E8] dark:border-[#383838] overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[#E8E8E8] dark:border-[#383838] flex items-center justify-between">
              <h3 className="font-serif text-xl sm:text-2xl font-normal">
                <span className="text-[#202020] dark:text-white">Daranga </span>
                <span className="text-[#C89D7C] dark:text-[#EFA1AA]">Gallery</span>
              </h3>
              <button
                type="button"
                onClick={() => setViewAllModalOpen(false)}
                aria-label="Close gallery"
                className="p-2 rounded-full text-[#555555] hover:text-[#202020] dark:text-[#BDBDBD] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {photos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => {
                    setViewAllModalOpen(false);
                    handleOpenLightbox(idx);
                  }}
                  className="relative aspect-square rounded-xl overflow-hidden bg-[#EAE6E1] dark:bg-[#202020] group cursor-pointer"
                >
                  <Image
                    src={photo.url}
                    alt={photo.title || `Daranga Gallery Photo ${idx + 1}`}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 50vw, 25vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      <Lightbox
        isOpen={lightboxOpen}
        images={lightboxUrls}
        currentIndex={currentIndex}
        onClose={() => setLightboxOpen(false)}
        onNavigate={(newIndex) => setCurrentIndex(newIndex)}
      />
    </section>
  );
}

