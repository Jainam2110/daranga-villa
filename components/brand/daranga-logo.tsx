"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";

export interface DarangaLogoProps {
  /**
   * Layout variant:
   * - "horizontal" / "stacked" / "seal": Full official Daranga Villas logo (mark + wordmark)
   * - "monogram": Square icon mark only
   */
  variant?: "horizontal" | "stacked" | "monogram" | "seal";
  /**
   * Color theme:
   * - "auto": Dark charcoal ink on light surfaces, crisp white ink on dark mode
   * - "gold" / "white": Crisp white ink for dark hero overlays & dark surfaces
   * - "dark": Dark charcoal ink for light surfaces
   */
  theme?: "auto" | "gold" | "dark" | "white";
  /**
   * Size presets: "xs" | "sm" | "md" | "lg" | "xl"
   */
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  /**
   * Optional boolean kept for backward-compatibility
   */
  withTagline?: boolean;
  /**
   * Additional custom CSS classes
   */
  className?: string;
  /**
   * Whether to wrap in a Link to "/"
   */
  asLink?: boolean;
  /**
   * Optional click handler
   */
  onClick?: () => void;
}

export function DarangaLogo({
  variant = "horizontal",
  theme = "auto",
  size = "md",
  className = "",
  asLink = false,
  onClick,
}: DarangaLogoProps) {
  const getSizeClasses = () => {
    if (variant === "monogram") {
      switch (size) {
        case "xs":
          return "h-6 w-6 sm:h-7 sm:w-7 aspect-square";
        case "sm":
          return "h-8 w-8 sm:h-9 sm:w-9 aspect-square";
        case "lg":
          return "h-12 w-12 sm:h-14 sm:w-14 aspect-square";
        case "xl":
          return "h-16 w-16 sm:h-20 sm:w-20 aspect-square";
        case "md":
        default:
          return "h-9 w-9 sm:h-11 sm:w-11 aspect-square";
      }
    }

    // Horizontal logo (daranga-logo-transparent.png is 978x172)
    switch (size) {
      case "xs":
        return "h-5 sm:h-6 aspect-[978/172]";
      case "sm":
        return "h-6 sm:h-7 aspect-[978/172]";
      case "lg":
        return "h-9 sm:h-11 lg:h-12 max-w-full aspect-[978/172]";
      case "xl":
        return "h-12 sm:h-14 lg:h-16 max-w-full aspect-[978/172]";
      case "md":
      default:
        return "h-7 sm:h-8 xl:h-9 aspect-[978/172]";
    }
  };

  const sizeClass = getSizeClasses();
  const isLightOnly = theme === "dark";
  const isDarkOnly = theme === "gold" || theme === "white";

  const lightVisibilityClass = isDarkOnly
    ? "hidden"
    : isLightOnly
    ? "block"
    : "block dark:hidden";

  const darkVisibilityClass = isLightOnly
    ? "hidden"
    : isDarkOnly
    ? "block"
    : "hidden dark:block";

  if (variant === "monogram") {
    const content = (
      <div className={`relative inline-flex items-center justify-center flex-shrink-0 ${sizeClass} ${className}`}>
        <Image
          src="/brand/daranga-icon-mark.png"
          alt="Daranga Villas"
          fill
          sizes="80px"
          priority
          className={`object-contain transition-transform duration-300 group-hover:scale-105 ${lightVisibilityClass}`}
        />
        <Image
          src="/brand/daranga-icon-mark-white.png"
          alt="Daranga Villas"
          fill
          sizes="80px"
          priority
          className={`object-contain transition-transform duration-300 group-hover:scale-105 ${darkVisibilityClass}`}
        />
      </div>
    );

    if (asLink) {
      return (
        <Link
          href="/"
          onClick={onClick}
          className="group inline-flex items-center cursor-pointer select-none focus:outline-none"
          aria-label="Daranga Villas Home"
        >
          {content}
        </Link>
      );
    }
    return (
      <div onClick={onClick} className="group inline-flex items-center select-none">
        {content}
      </div>
    );
  }

  const content = (
    <div className={`relative inline-flex items-center justify-center flex-shrink-0 ${sizeClass} ${className}`}>
      <Image
        src="/brand/daranga-logo-transparent.png"
        alt="Daranga Villas"
        fill
        sizes="(max-width: 768px) 220px, 340px"
        priority
        className={`object-contain transition-transform duration-300 group-hover:scale-[1.02] ${lightVisibilityClass}`}
      />
      <Image
        src="/brand/daranga-logo-white.png"
        alt="Daranga Villas"
        fill
        sizes="(max-width: 768px) 220px, 340px"
        priority
        className={`object-contain transition-transform duration-300 group-hover:scale-[1.02] drop-shadow-[0_1px_6px_rgba(0,0,0,0.35)] ${darkVisibilityClass}`}
      />
    </div>
  );

  if (asLink) {
    return (
      <Link
        href="/"
        onClick={onClick}
        className="group inline-flex items-center cursor-pointer select-none focus:outline-none"
        aria-label="Daranga Villas Home"
      >
        {content}
      </Link>
    );
  }

  return (
    <div onClick={onClick} className="group inline-flex items-center select-none">
      {content}
    </div>
  );
}
