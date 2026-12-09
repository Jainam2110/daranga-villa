import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Villa, { IVilla } from "@/models/Villa";
import VillaPriceRule, { IVillaPriceRule } from "@/models/VillaPriceRule";
import { normalizeDateToUTCMidnight, formatDateISO } from "./availability";

export interface NightlyRateDetail {
  date: string; // YYYY-MM-DD
  price: number;
  ruleType: "DATE_SPECIFIC" | "SEASONAL" | "WEEKEND" | "BASE";
  ruleName: string;
  ruleId?: string;
}

export interface PricingCalculationResult {
  nights: number;
  nightlyRates: NightlyRateDetail[];
  totalAmount: number;
  averageNightlyRate: number;
  baseVillaPrice: number;
  weekendPrice?: number;
}

export interface EffectiveDailyPrice {
  date: string; // YYYY-MM-DD
  dayOfWeek: number; // 0=Sunday, 6=Saturday
  price: number;
  ruleType: "DATE_SPECIFIC" | "SEASONAL" | "WEEKEND" | "BASE";
  ruleName: string;
  ruleId?: string;
  isWeekend: boolean;
}

/**
 * Determine if a normalized UTC date corresponds to a weekend night (Friday or Saturday night stay).
 */
export function isWeekendNight(date: Date): boolean {
  const day = date.getUTCDay();
  return day === 5 || day === 6; // Friday (5) or Saturday (6)
}

/**
 * Compute the effective price for a single night given the villa and all active rules.
 *
 * Pricing rules:
 * 1. Date-specific price takes priority over seasonal price.
 * 2. Seasonal price takes priority over weekday/weekend base price.
 * 3. Weekday/weekend base price takes priority over base villa price.
 * 4. Base villa price is the final fallback.
 *
 * Conflict Resolution / Ties:
 * - Within Date-Specific: Higher priority wins; ties resolved by latest updated.
 * - Within Seasonal: Higher priority wins; ties resolved by narrower date range (more specific), then latest updated.
 */
export function evaluateEffectivePriceForDate(
  date: Date,
  villa: { pricePerNight: number; weekendPricePerNight?: number },
  rules: IVillaPriceRule[]
): NightlyRateDetail {
  const dateStr = formatDateISO(date);
  const dateTime = date.getTime();

  // Filter rules that enclose this date
  const activeRulesForDate = rules.filter((r) => {
    const start = normalizeDateToUTCMidnight(r.startDate).getTime();
    const end = normalizeDateToUTCMidnight(r.endDate).getTime();
    return dateTime >= start && dateTime <= end;
  });

  // Priority 1: Date-Specific Overrides
  const dateSpecificRules = activeRulesForDate.filter((r) => r.type === "DATE_SPECIFIC");
  if (dateSpecificRules.length > 0) {
    // Sort by priority desc, then updatedAt desc
    dateSpecificRules.sort((a, b) => {
      const pDiff = (b.priority || 0) - (a.priority || 0);
      if (pDiff !== 0) return pDiff;
      const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      return bTime - aTime;
    });

    const chosen = dateSpecificRules[0];
    return {
      date: dateStr,
      price: chosen.pricePerNight,
      ruleType: "DATE_SPECIFIC",
      ruleName: chosen.name || "Date-Specific Override",
      ruleId: chosen._id ? chosen._id.toString() : undefined,
    };
  }

  // Priority 2: Seasonal Overrides
  const seasonalRules = activeRulesForDate.filter((r) => r.type === "SEASONAL");
  if (seasonalRules.length > 0) {
    seasonalRules.sort((a, b) => {
      // 1. Explicit priority
      const pDiff = (b.priority || 0) - (a.priority || 0);
      if (pDiff !== 0) return pDiff;

      // 2. Narrower duration (more specific seasonal window)
      const aDur = Math.abs(new Date(a.endDate).getTime() - new Date(a.startDate).getTime());
      const bDur = Math.abs(new Date(b.endDate).getTime() - new Date(b.startDate).getTime());
      if (aDur !== bDur) return aDur - bDur; // smaller duration first

      // 3. Latest updated
      const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      return bTime - aTime;
    });

    const chosen = seasonalRules[0];
    return {
      date: dateStr,
      price: chosen.pricePerNight,
      ruleType: "SEASONAL",
      ruleName: chosen.name || "Seasonal Rate",
      ruleId: chosen._id ? chosen._id.toString() : undefined,
    };
  }

  // Priority 3: Weekend Price (Friday or Saturday night)
  const isWeekend = isWeekendNight(date);
  if (
    isWeekend &&
    typeof villa.weekendPricePerNight === "number" &&
    villa.weekendPricePerNight > 0
  ) {
    return {
      date: dateStr,
      price: villa.weekendPricePerNight,
      ruleType: "WEEKEND",
      ruleName: "Weekend Rate",
    };
  }

  // Priority 4: Base Villa Price
  return {
    date: dateStr,
    price: villa.pricePerNight,
    ruleType: "BASE",
    ruleName: "Base Nightly Rate",
  };
}

/**
 * Server-authoritative calculation of nightly breakdown and total amount for a stay.
 */
export async function calculateNightlyPrices({
  villaId,
  checkIn,
  checkOut,
  existingVilla,
}: {
  villaId: string;
  checkIn: string | Date;
  checkOut: string | Date;
  existingVilla?: IVilla | null;
}): Promise<PricingCalculationResult> {
  const checkInDate = normalizeDateToUTCMidnight(checkIn);
  const checkOutDate = normalizeDateToUTCMidnight(checkOut);

  if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime())) {
    throw new Error("Invalid check-in or check-out date.");
  }

  if (checkInDate >= checkOutDate) {
    throw new Error("Check-out date must be strictly after check-in date.");
  }

  await connectToDatabase();

  let villa = existingVilla;
  if (!villa) {
    villa = await Villa.findById(villaId).lean<IVilla>();
  }

  if (!villa) {
    throw new Error(`Villa not found with ID '${villaId}'.`);
  }

  // Fetch all active price rules that overlap with the stay window
  // (startDate < checkOutDate AND endDate >= checkInDate)
  const rules = await VillaPriceRule.find({
    villaId: new mongoose.Types.ObjectId(villaId),
    startDate: { $lt: checkOutDate },
    endDate: { $gte: checkInDate },
  }).lean<IVillaPriceRule[]>();

  const nightlyRates: NightlyRateDetail[] = [];
  let totalAmount = 0;

  const current = new Date(checkInDate.getTime());
  while (current.getTime() < checkOutDate.getTime()) {
    const detail = evaluateEffectivePriceForDate(
      current,
      {
        pricePerNight: villa.pricePerNight,
        weekendPricePerNight: villa.weekendPricePerNight,
      },
      rules
    );

    nightlyRates.push(detail);
    totalAmount += detail.price;

    // Advance 1 day in UTC
    current.setUTCDate(current.getUTCDate() + 1);
  }

  const nights = nightlyRates.length;
  const averageNightlyRate = nights > 0 ? Math.round(totalAmount / nights) : villa.pricePerNight;

  return {
    nights,
    nightlyRates,
    totalAmount,
    averageNightlyRate,
    baseVillaPrice: villa.pricePerNight,
    weekendPrice: villa.weekendPricePerNight,
  };
}

/**
 * Generate calendar matrix of daily effective prices for a specific month.
 */
export async function getEffectiveDailyPricesForMonth({
  villaId,
  year,
  month,
}: {
  villaId: string;
  year: number;
  month: number; // 1-12
}): Promise<{
  days: EffectiveDailyPrice[];
  villa: {
    _id: string;
    name: string;
    pricePerNight: number;
    weekendPricePerNight?: number;
  };
  rules: IVillaPriceRule[];
}> {
  await connectToDatabase();

  const villa = await Villa.findById(villaId).lean<IVilla>();
  if (!villa) {
    throw new Error(`Villa not found with ID '${villaId}'.`);
  }

  // Start & End of month in UTC
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd = new Date(Date.UTC(year, month, 0)); // last day of month

  const rules = await VillaPriceRule.find({
    villaId: new mongoose.Types.ObjectId(villaId),
    startDate: { $lte: monthEnd },
    endDate: { $gte: monthStart },
  })
    .sort({ priority: -1, createdAt: -1 })
    .lean<IVillaPriceRule[]>();

  const days: EffectiveDailyPrice[] = [];
  const current = new Date(monthStart.getTime());

  while (current.getTime() <= monthEnd.getTime()) {
    const detail = evaluateEffectivePriceForDate(
      current,
      {
        pricePerNight: villa.pricePerNight,
        weekendPricePerNight: villa.weekendPricePerNight,
      },
      rules
    );

    days.push({
      date: detail.date,
      dayOfWeek: current.getUTCDay(),
      price: detail.price,
      ruleType: detail.ruleType,
      ruleName: detail.ruleName,
      ruleId: detail.ruleId,
      isWeekend: isWeekendNight(current),
    });

    current.setUTCDate(current.getUTCDate() + 1);
  }

  return {
    days,
    villa: {
      _id: villa._id.toString(),
      name: villa.name,
      pricePerNight: villa.pricePerNight,
      weekendPricePerNight: villa.weekendPricePerNight,
    },
    rules,
  };
}

/**
 * Calculate the exact 50% advance payment amount on the server.
 */
export function calculateAdvancePayment(totalAmount: number): number {
  if (typeof totalAmount !== "number" || totalAmount <= 0) return 0;
  return Math.round(totalAmount * 0.5);
}

/**
 * Calculate remaining outstanding balance.
 */
export function calculateRemainingBalance(totalAmount: number, amountPaid: number): number {
  const safeTotal = typeof totalAmount === "number" ? totalAmount : 0;
  const safePaid = typeof amountPaid === "number" ? amountPaid : 0;
  return Math.max(0, safeTotal - safePaid);
}
