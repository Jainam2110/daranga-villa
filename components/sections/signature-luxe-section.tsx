"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin, Users, Bed, Sparkles } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Villa } from "@/types/villa";
import { getPrimaryVillaImageUrl } from "@/lib/utils/image";
import { getVillaAddress } from "@/lib/utils/villa-location";

interface SignatureLuxeSectionProps {
  villas: Villa[];
  onSelectVilla?: (villaId: string) => void;
}

export function SignatureLuxeSection({ villas, onSelectVilla }: SignatureLuxeSectionProps) {
  if (!villas || villas.length === 0) return null;

  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-[#202020] dark:bg-[#121212] text-white overflow-hidden select-none">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Sticky Editorial Column */}
          <div className="lg:col-span-4 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#EFA1AA] text-[10px] font-semibold uppercase tracking-[0.25em]">
              <Sparkles className="w-3 h-3" />
              THE SIGNATURE COLLECTION
            </span>

            <h2 className="font-serif text-4xl sm:text-5xl font-normal tracking-tight leading-[1.08] text-white">
              Daranga <span className="text-[#EFA1AA] italic">Luxe</span>
            </h2>

            <p className="text-xs sm:text-sm text-[#BDBDBD] font-light leading-relaxed max-w-sm">
              A curated showcase of our most sought-after private estates in Udaipur — offering unmatched privacy, bespoke butler hospitality, and timeless architectural charm.
            </p>

            <div className="flex items-center gap-3 pt-1">
              <Link
                href="/villas"
                className="px-6 py-3 rounded-full bg-white hover:bg-[#FCFBF9] text-[#202020] text-xs font-bold uppercase tracking-[0.16em] inline-flex items-center gap-2 transition-all hover:scale-105 active:scale-95 shadow-lg"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Right Horizontal Signature Cards Strip */}
          <div className="lg:col-span-8">
            <div className="flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-2 -mx-4 px-4 lg:mx-0 lg:px-0">
              {villas.map((villa) => {
                const cover =
                  villa.images && villa.images.length > 0
                    ? getPrimaryVillaImageUrl(villa.images)
                    : villa.imageUrl || getPrimaryVillaImageUrl(villa.images);
                const slug = villa.slug || villa.id;

                return (
                  <Link
                    key={villa.id || villa._id}
                    href={`/villas/${slug}`}
                    onClick={() => onSelectVilla?.(villa.id)}
                    className="group relative flex-shrink-0 w-[78vw] sm:w-[290px] md:w-[310px] snap-start rounded-[22px] overflow-hidden bg-[#171717] border border-white/15 hover:border-[#EFA1AA]/60 transition-all duration-300 shadow-xl flex flex-col"
                  >
                    {/* Tall Editorial Image */}
                    <div className="relative aspect-[4/5] w-full overflow-hidden">
                      <Image
                        src={cover}
                        alt={villa.name}
                        fill
                        sizes="(max-width: 640px) 80vw, 310px"
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/20" />

                      {/* Top Tag Pill */}
                      <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-[10px] font-semibold uppercase tracking-wider text-white">
                          {villa.bedrooms || 3} BHK
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white/95 text-[#202020] text-[10px] font-bold">
                          ₹{villa.pricePerNight.toLocaleString("en-IN")}/night
                        </span>
                      </div>

                      {/* Bottom Content Overlay */}
                      <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 space-y-2">
                        <div className="flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[#F6C7CA] font-medium">
                          <MapPin className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate">
                            {getVillaAddress(villa.location, "Udaipur, Rajasthan")}
                          </span>
                        </div>

                        <h3 className="font-serif text-xl sm:text-2xl font-normal text-white group-hover:text-[#F6C7CA] transition-colors truncate">
                          {villa.name}
                        </h3>

                        <div className="flex items-center justify-between pt-2 border-t border-white/15 text-[11px] text-white/80">
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3 h-3 text-[#EFA1AA]" />
                              <span>{villa.maxGuests || 6}</span>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Bed className="w-3 h-3 text-[#EFA1AA]" />
                              <span>{villa.bedrooms || 3} BHK</span>
                            </span>
                          </div>

                          <span className="inline-flex items-center gap-1 text-white font-semibold uppercase text-[10px] tracking-wider group-hover:translate-x-0.5 transition-transform">
                            <span>View</span>
                            <ArrowRight className="w-3 h-3 text-[#EFA1AA]" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
