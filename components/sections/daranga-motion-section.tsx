"use client";

import React, { useState, useEffect, useRef } from "react";
import { Container } from "@/components/ui/container";
import { DarangaLogo } from "@/components/brand/daranga-logo";

interface TimePhase {
  id: string;
  timeText: string;
  caption: string;
  progress: number;
}

const TIME_PHASES: TimePhase[] = [
  {
    id: "morning",
    timeText: "07:30 AM",
    caption: "Crisp daylight & still waters",
    progress: 12,
  },
  {
    id: "sunset",
    timeText: "05:45 PM",
    caption: "Golden light behind the hills",
    progress: 48,
  },
  {
    id: "twilight",
    timeText: "07:15 PM",
    caption: "Warm arches & dusk glow",
    progress: 74,
  },
  {
    id: "night",
    timeText: "10:00 PM",
    caption: "Starlit sky & lit pool",
    progress: 96,
  },
];

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function lerpHex(hexA: string, hexB: string, t: number) {
  const pa = parseInt(hexA.slice(1), 16);
  const pb = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const b = Math.round(lerp(pa & 255, pb & 255, t));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

// Smoothly interpolate color stops tuned to Daranga's signature Blush, Peach, Pastel Blue & Wine-Plum palette
function samplePalette(progress: number) {
  const stops = [
    {
      at: 0,
      skyTop: "#CFE4F7",
      skyMid: "#F6D2B8",
      skyBot: "#FCFBF9",
      hillBack: "#94848B",
      hillFront: "#5E4852",
      poolTop: "#6BB7D6",
      poolBot: "#3E89AC",
      orb: "#FFF5D6",
      villaWall: "#F5ECE4",
    },
    {
      at: 45,
      skyTop: "#662B41",
      skyMid: "#EFA1AA",
      skyBot: "#F6D2B8",
      hillBack: "#4D1F31",
      hillFront: "#321521",
      poolTop: "#9B566F",
      poolBot: "#48263D",
      orb: "#FBE9DC",
      villaWall: "#4B2C38",
    },
    {
      at: 74,
      skyTop: "#3B1726",
      skyMid: "#5D263B",
      skyBot: "#A2586A",
      hillBack: "#2B121D",
      hillFront: "#1F0E16",
      poolTop: "#35667F",
      poolBot: "#1F3F54",
      orb: "#F6D2B8",
      villaWall: "#2C1B23",
    },
    {
      at: 100,
      skyTop: "#141218",
      skyMid: "#1F1821",
      skyBot: "#2A1B24",
      hillBack: "#1A151D",
      hillFront: "#120E14",
      poolTop: "#225D7B",
      poolBot: "#143B54",
      orb: "#FCFBF9",
      villaWall: "#201B20",
    },
  ];

  const clamped = Math.max(0, Math.min(100, progress));
  let idx = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    if (clamped >= stops[i].at) idx = i;
  }
  const sA = stops[idx];
  const sB = stops[Math.min(idx + 1, stops.length - 1)];
  const span = Math.max(1, sB.at - sA.at);
  const t = Math.max(0, Math.min(1, (clamped - sA.at) / span));

  return {
    skyTop: lerpHex(sA.skyTop, sB.skyTop, t),
    skyMid: lerpHex(sA.skyMid, sB.skyMid, t),
    skyBot: lerpHex(sA.skyBot, sB.skyBot, t),
    hillBack: lerpHex(sA.hillBack, sB.hillBack, t),
    hillFront: lerpHex(sA.hillFront, sB.hillFront, t),
    poolTop: lerpHex(sA.poolTop, sB.poolTop, t),
    poolBot: lerpHex(sA.poolBot, sB.poolBot, t),
    orb: lerpHex(sA.orb, sB.orb, t),
    villaWall: lerpHex(sA.villaWall, sB.villaWall, t),
    starOpacity: Math.max(0, Math.min(1, (clamped - 58) / 32)),
    windowGlow: Math.max(0.08, Math.min(0.95, (clamped - 35) / 50)),
    poolGlow: Math.max(0.15, Math.min(0.95, (clamped - 50) / 45)),
    signGlow: Math.max(0, Math.min(1, (clamped - 50) / 38)),
    signText: lerpHex(
      "#171717",
      "#FFF3DD",
      Math.max(0, Math.min(1, (clamped - 44) / 30))
    ),
    signBoard: lerpHex(
      "#FFFFFF",
      "#141115",
      Math.max(0, Math.min(1, (clamped - 44) / 30))
    ),
    signBorder: lerpHex(
      "#202020",
      "#F6D2B8",
      Math.max(0, Math.min(1, (clamped - 44) / 30))
    ),
  };
}

export function DarangaMotionSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(12);
  const [isVisible, setIsVisible] = useState(false);
  const [scrollShift, setScrollShift] = useState(0);

  // Trigger SVG architectural stroke-draw when scrolled into view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Scroll-driven Morning -> Sunset -> Twilight -> Night scrubbing & parallax
  useEffect(() => {
    let rafId = 0;

    const updateFromScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = sectionRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight || 800;

        // Parallax offset
        const p = Math.max(
          -1,
          Math.min(1, (vh / 2 - (rect.top + rect.height / 2)) / vh)
        );
        setScrollShift(p * 14);

        const startY = vh * 0.88;
        const endY = vh * 0.28 - rect.height;
        const raw = (startY - rect.top) / Math.max(1, startY - endY);
        const pct = Math.max(0, Math.min(100, raw * 100));
        setProgress(pct);
      });
    };

    window.addEventListener("scroll", updateFromScroll, { passive: true });
    updateFromScroll();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateFromScroll);
    };
  }, []);

  const palette = samplePalette(progress);

  // Arc trajectory for Sun (0..65) and Rising Moon (66..100)
  const sunT = Math.min(1, progress / 68);
  const sunX = 110 + sunT * 520;
  const sunY = 120 + Math.sin(sunT * Math.PI) * -55 + (progress > 45 ? (progress - 45) * 4.5 : 0);
  const sunOpacity = progress < 72 ? Math.max(0, 1 - Math.max(0, (progress - 52) / 20)) : 0;

  const moonT = Math.max(0, Math.min(1, (progress - 62) / 38));
  const moonX = 560 - moonT * 310;
  const moonY = 235 - moonT * 135;
  const moonOpacity = progress > 60 ? Math.min(1, (progress - 60) / 18) : 0;

  const nearestPhase = TIME_PHASES.reduce((closest, cur) =>
    Math.abs(cur.progress - progress) < Math.abs(closest.progress - progress)
      ? cur
      : closest
  );

  return (
    <section
      ref={sectionRef}
      className="py-12 sm:py-16 lg:py-20 bg-[#FCFBF9] dark:bg-[#171717] text-[#202020] dark:text-[#FCFBF9] overflow-hidden border-t border-[#E8E8E8] dark:border-[#383838] transition-colors duration-200 select-none"
    >
      <Container>
        {/* Minimal Centered Daranga Dual-Tone Heading */}
        <div className="text-center mb-6 sm:mb-8">
          <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-[#C89D7C] dark:text-[#EFA1AA] block mb-1.5">
            DARANGA SANCTUARIES
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight">
            <span className="text-[#202020] dark:text-[#FCFBF9]">Every Hour at </span>
            <span className="italic text-[#C89D7C] dark:text-[#EFA1AA]">Daranga</span>
          </h2>
        </div>

        {/* Full-Width Interactive Daranga Sky-to-Pool Canvas */}
        <div className="relative w-full rounded-2xl sm:rounded-3xl overflow-hidden border border-[#E8E8E8] dark:border-[#383838] shadow-lg bg-[#201B20]">
          <div className="relative w-full aspect-[16/11] sm:aspect-[16/8] lg:aspect-[16/7] overflow-hidden">
            <svg
              viewBox="0 0 1000 480"
              preserveAspectRatio="xMidYMid slice"
              className="w-full h-full block"
            >
              <defs>
                <linearGradient id="dynamicSky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={palette.skyTop} />
                  <stop offset="52%" stopColor={palette.skyMid} />
                  <stop offset="100%" stopColor={palette.skyBot} />
                </linearGradient>
                <linearGradient id="dynamicPool" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={palette.poolTop} />
                  <stop offset="100%" stopColor={palette.poolBot} />
                </linearGradient>
                <radialGradient id="poolLightGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#9BD3F5" stopOpacity={palette.poolGlow * 0.55} />
                  <stop offset="100%" stopColor="#9BD3F5" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="windowAmbient" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFD89B" stopOpacity={palette.windowGlow} />
                  <stop offset="100%" stopColor="#FFD89B" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="signHaloGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFE2B8" stopOpacity={palette.signGlow * 0.55} />
                  <stop offset="60%" stopColor="#EFA1AA" stopOpacity={palette.signGlow * 0.25} />
                  <stop offset="100%" stopColor="#EFA1AA" stopOpacity="0" />
                </radialGradient>
                <filter id="darangaSignGlow" x="-30%" y="-60%" width="160%" height="220%">
                  <feGaussianBlur stdDeviation={palette.signGlow * 4.5} result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Sky */}
              <rect width="1000" height="480" fill="url(#dynamicSky)" />

              {/* Night Stars */}
              <g fill="#FFF7EB" opacity={palette.starOpacity}>
                <circle cx="95" cy="52" r="1.6" />
                <circle cx="170" cy="84" r="1.1" />
                <circle cx="285" cy="40" r="1.5" />
                <circle cx="410" cy="70" r="1.2" />
                <circle cx="560" cy="46" r="1.8" />
                <circle cx="690" cy="78" r="1.3" />
                <circle cx="820" cy="44" r="1.6" />
                <circle cx="920" cy="68" r="1.2" />
                <circle cx="755" cy="112" r="1.4" />
                <circle cx="135" cy="126" r="1.1" />
              </g>

              {/* Travelling Sun */}
              <g
                opacity={sunOpacity}
                style={{
                  transform: `translate3d(0, ${scrollShift * 0.4}px, 0)`,
                }}
              >
                <circle cx={sunX} cy={sunY} r="72" fill={palette.orb} opacity="0.18" />
                <circle cx={sunX} cy={sunY} r="36" fill={palette.orb} />
              </g>

              {/* Rising Moon */}
              <g
                opacity={moonOpacity}
                style={{
                  transform: `translate3d(0, ${scrollShift * 0.35}px, 0)`,
                }}
              >
                <circle cx={moonX} cy={moonY} r="48" fill="#DDEEFF" opacity="0.14" />
                <circle cx={moonX} cy={moonY} r="22" fill="#F7F4EC" />
                <circle cx={moonX + 8} cy={moonY - 5} r="18" fill={palette.skyTop} />
              </g>

              {/* Distant Hill Silhouette */}
              <path
                d="M0 280 Q140 190 295 250 T610 230 T880 255 L1000 225 L1000 350 L0 350 Z"
                fill={palette.hillBack}
                style={{ transform: `translate3d(0, ${scrollShift * 0.25}px, 0)` }}
              />

              {/* Foreground Ridge */}
              <path
                d="M0 315 Q165 235 335 290 T700 268 L1000 298 L1000 385 L0 385 Z"
                fill={palette.hillFront}
                stroke="#F6C7CA"
                strokeOpacity="0.28"
                strokeWidth="1.4"
                strokeDasharray="1400"
                strokeDashoffset={isVisible ? 0 : 1400}
                style={{ transition: "stroke-dashoffset 1.4s ease-out" }}
              />

              {/* Garden Lawn */}
              <path d="M0 355 L460 355 L395 480 L0 480 Z" fill="#18261E" />
              <circle cx="84" cy="355" r="24" fill="#233A2D" />
              <circle cx="128" cy="360" r="18" fill="#2C4938" />
              <circle cx="168" cy="362" r="14" fill="#203529" />

              {/* Udaipur Arched Villa Architecture */}
              <g>
                <rect
                  x="420"
                  y="198"
                  width="430"
                  height="157"
                  rx="6"
                  fill={palette.villaWall}
                  stroke="#F6D2B8"
                  strokeOpacity="0.35"
                  strokeWidth="1.6"
                  strokeDasharray="1400"
                  strokeDashoffset={isVisible ? 0 : 1400}
                  style={{ transition: "stroke-dashoffset 1.6s ease-out 0.15s" }}
                />
                {/* Terrace Canopy */}
                <rect
                  x="455"
                  y="176"
                  width="310"
                  height="22"
                  rx="3"
                  fill={palette.villaWall}
                  stroke="#F6D2B8"
                  strokeOpacity="0.3"
                  strokeWidth="1.2"
                />

                {/* Architectural Rooftop Name Board: DARANGA VILLA (Crisp by Day, Glows by Night) */}
                <g>
                  {/* Warm night sky halo behind the signboard */}
                  <ellipse
                    cx="610"
                    cy="150"
                    rx="170"
                    ry="44"
                    fill="url(#signHaloGrad)"
                  />
                  {/* Signboard mounting struts */}
                  <line x1="515" y1="168" x2="515" y2="176" stroke="#3D312E" strokeWidth="2.5" />
                  <line x1="705" y1="168" x2="705" y2="176" stroke="#3D312E" strokeWidth="2.5" />
                  {/* Signboard frame */}
                  <rect
                    x="466"
                    y="132"
                    width="288"
                    height="37"
                    rx="5"
                    fill={palette.signBoard}
                    stroke={palette.signBorder}
                    strokeOpacity={0.85}
                    strokeWidth="1.6"
                  />
                  {/* Crisp DARANGA VILLA Name (Black on Light by Day, Glowing by Night) */}
                  <text
                    x="610"
                    y="156"
                    textAnchor="middle"
                    fill={palette.signText}
                    filter={palette.signGlow > 0.05 ? "url(#darangaSignGlow)" : undefined}
                    style={{
                      fontFamily: "var(--font-serif), Georgia, serif",
                      fontSize: "16px",
                      letterSpacing: "0.26em",
                      fontWeight: 600,
                    }}
                  >
                    DARANGA VILLA
                  </text>
                </g>

                {/* Illuminated Sandstone Arches */}
                {[462, 578, 694].map((xPos) => (
                  <g key={xPos}>
                    <path
                      d={`M${xPos} 355 V268 Q${xPos + 40} 232 ${xPos + 80} 268 V355 Z`}
                      fill="#171418"
                      stroke="#FBE9DC"
                      strokeOpacity="0.45"
                      strokeWidth="1.4"
                    />
                    <ellipse
                      cx={xPos + 40}
                      cy="315"
                      rx="36"
                      ry="44"
                      fill="url(#windowAmbient)"
                    />
                  </g>
                ))}
              </g>

              {/* Infinity Swimming Pool */}
              <g>
                <polygon
                  points="440,355 960,355 925,470 385,470"
                  fill="url(#dynamicPool)"
                  stroke="#FFFFFF"
                  strokeOpacity="0.25"
                  strokeWidth="1.4"
                />
                <ellipse cx="690" cy="414" rx="185" ry="42" fill="url(#poolLightGlow)" />

                {/* Subtle Shimmering DARANGA VILLA Name Reflection on Night Pool Water */}
                <text
                  x="610"
                  y="404"
                  textAnchor="middle"
                  fill="#FFE8CA"
                  opacity={palette.signGlow * 0.22}
                  transform="translate(0, 808) scale(1, -1)"
                  style={{
                    fontFamily: "var(--font-serif), Georgia, serif",
                    fontSize: "14px",
                    letterSpacing: "0.26em",
                    fontWeight: 500,
                  }}
                >
                  DARANGA VILLA
                </text>

                {/* Animated Pool Water Ripples */}
                <path
                  d="M480 392 Q540 384 600 392 T720 392 T840 392"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  opacity="0.45"
                >
                  <animate
                    attributeName="d"
                    dur="4.2s"
                    repeatCount="indefinite"
                    values="M480 392 Q540 384 600 392 T720 392 T840 392; M480 392 Q540 400 600 392 T720 392 T840 392; M480 392 Q540 384 600 392 T720 392 T840 392"
                  />
                </path>
                <path
                  d="M445 430 Q515 422 585 430 T725 430 T865 430"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity="0.32"
                >
                  <animate
                    attributeName="d"
                    dur="5.5s"
                    repeatCount="indefinite"
                    values="M445 430 Q515 422 585 430 T725 430 T865 430; M445 430 Q515 438 585 430 T725 430 T865 430; M445 430 Q515 422 585 430 T725 430 T865 430"
                  />
                </path>
              </g>
            </svg>

            {/* Floating Minimal Time & Mood Pill */}
            <div className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#202020]/70 backdrop-blur-md border border-white/20 text-white text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EFA1AA]" />
              <span className="tabular-nums font-semibold">{nearestPhase.timeText}</span>
              <span className="text-white/40 hidden sm:inline">•</span>
              <span className="text-white/90 hidden sm:inline">{nearestPhase.caption}</span>
            </div>

            {/* Subtle Daranga Brand Crest Badge (Bottom Left) */}
            <div className="hidden sm:flex absolute bottom-5 left-5 items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#202020]/65 backdrop-blur-md border border-white/15">
              <DarangaLogo variant="monogram" size="xs" theme="white" />
              <span className="text-[10px] font-serif tracking-[0.2em] uppercase text-[#FCFBF9]">
                Daranga · Udaipur
              </span>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
