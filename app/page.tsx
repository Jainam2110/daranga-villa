import React from "react";
import type { Metadata } from "next";
import { getActiveVillas } from "@/lib/api/villas";
import { getActiveHeroSlides } from "@/lib/api/hero-slides";
import { getActiveGalleryPhotos } from "@/lib/api/gallery";
import { HomePageClient } from "@/components/home/home-page-client";
import { getPrimaryVillaImageUrl } from "@/lib/utils/image";
import { getCanonicalUrl, getSiteUrl } from "@/lib/seo";

// Ensure page revalidates or dynamically fetches latest active MongoDB villas & slides
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  let ogImageUrl = `${siteUrl}/brand/daranga-logo-full.png`;

  try {
    const [activeVillas, heroSlides] = await Promise.all([
      getActiveVillas(),
      getActiveHeroSlides(),
    ]);

    const firstCustomSlide = heroSlides.find(
      (s) => s.url && !s.url.includes("/images/hero/heroimg.webp")
    );
    const firstVillaImg =
      activeVillas.length > 0 ? getPrimaryVillaImageUrl(activeVillas[0].images) : "";

    if (firstVillaImg) {
      ogImageUrl = firstVillaImg.startsWith("http")
        ? firstVillaImg
        : `${siteUrl}${firstVillaImg}`;
    } else if (firstCustomSlide?.url) {
      ogImageUrl = firstCustomSlide.url.startsWith("http")
        ? firstCustomSlide.url
        : `${siteUrl}${firstCustomSlide.url}`;
    }
  } catch {
    // Fallback cleanly to brand logo
  }

  return {
    title: "Daranga Villas | Luxury Private Villas in Udaipur",
    description:
      "Book private luxury villas in Udaipur for family retreats, corporate getaways, and weekend stays featuring private pools, mountain views, and 24/7 hospitality.",
    alternates: {
      canonical: getCanonicalUrl("/"),
    },
    openGraph: {
      title: "Daranga Villas | Luxury Private Villas in Udaipur",
      description:
        "Book private luxury villas in Udaipur for family retreats, corporate getaways, and weekend stays featuring private pools.",
      url: getCanonicalUrl("/"),
      siteName: "Daranga Villas",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: "Daranga Villas Udaipur Luxury Sanctuaries",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "Daranga Villas | Luxury Private Villas in Udaipur",
      description:
        "Book private luxury villas in Udaipur for family retreats, corporate getaways, and weekend stays.",
      images: [ogImageUrl],
    },
  };
}

export default async function Home() {
  const [activeVillas, heroSlides, galleryPhotos] = await Promise.all([
    getActiveVillas(),
    getActiveHeroSlides(),
    getActiveGalleryPhotos(),
  ]);

  return (
    <HomePageClient
      villas={activeVillas}
      customHeroSlides={heroSlides}
      customGalleryPhotos={galleryPhotos}
    />
  );
}

