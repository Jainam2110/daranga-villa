"use client";

import React, { useState } from "react";
import { MapPin, Map as MapIcon, Satellite } from "lucide-react";

export interface VillaLocationMapProps {
  latitude: number;
  longitude: number;
  address: string;
  villaName: string;
}

type MapMode = "street" | "satellite";

export function VillaLocationMap({
  latitude,
  longitude,
  address,
  villaName,
}: VillaLocationMapProps) {
  const [mapMode, setMapMode] = useState<MapMode>("street");

  const safeLat = Number(latitude);
  const safeLng = Number(longitude);
  const isValidCoords =
    !isNaN(safeLat) &&
    !isNaN(safeLng) &&
    safeLat >= -90 &&
    safeLat <= 90 &&
    safeLng >= -180 &&
    safeLng <= 180 &&
    !(safeLat === 0 && safeLng === 0);

  if (!isValidCoords) {
    return (
      <div className="w-full p-6 text-center rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] space-y-2">
        <MapPin className="w-6 h-6 mx-auto text-[#EFA1AA]" />
        <h4 className="font-serif text-base font-semibold text-[#202020] dark:text-[#FCFBF8]">
          Exact Location Not Configured
        </h4>
        <p className="text-xs text-[#66635F] dark:text-[#BDB8B0]">
          {address || "Please contact our concierge team for exact location details."}
        </p>
      </div>
    );
  }

  const tCode = mapMode === "satellite" ? "k" : "m";
  const embedSrc = `https://maps.google.com/maps?q=${safeLat},${safeLng}&hl=en&z=16&t=${tCode}&output=embed`;

  return (
    <div className="relative isolate w-full h-[300px] sm:h-[380px] rounded-2xl sm:rounded-3xl overflow-hidden border border-[#E8E8E8] dark:border-[#383633] bg-[#F7F6F3] dark:bg-[#171717] shadow-xs">
      <iframe
        key={`${safeLat}-${safeLng}-${mapMode}`}
        title={`${villaName || "Villa"} - Google Maps Location`}
        src={embedSrc}
        width="100%"
        height="100%"
        style={{ border: 0, width: "100%", height: "100%", display: "block" }}
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
        className="w-full h-full block"
      />

      {/* Map / Satellite Mode Toggle */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 p-1 bg-[#202020]/90 backdrop-blur-md rounded-full border border-white/20 shadow-lg">
        <button
          type="button"
          onClick={() => setMapMode("street")}
          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer ${
            mapMode === "street"
              ? "bg-white text-[#202020] shadow-xs"
              : "text-stone-300 hover:text-white"
          }`}
        >
          <MapIcon className="w-3 h-3" />
          <span>Map</span>
        </button>
        <button
          type="button"
          onClick={() => setMapMode("satellite")}
          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer ${
            mapMode === "satellite"
              ? "bg-white text-[#202020] shadow-xs"
              : "text-stone-300 hover:text-white"
          }`}
        >
          <Satellite className="w-3 h-3" />
          <span>Satellite</span>
        </button>
      </div>
    </div>
  );
}
