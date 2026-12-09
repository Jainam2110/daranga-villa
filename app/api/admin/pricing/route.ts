import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import Villa from "@/models/Villa";
import VillaPriceRule, { PriceRuleType } from "@/models/VillaPriceRule";
import {
  getEffectiveDailyPricesForMonth,
  calculateNightlyPrices,
} from "@/lib/booking/pricing";
import { normalizeDateToUTCMidnight } from "@/lib/booking/availability";

export async function GET(request: Request) {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json(
        { success: false, error: "Unauthorized access. Admin privileges required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const villaId = searchParams.get("villaId");
    const yearRaw = searchParams.get("year");
    const monthRaw = searchParams.get("month");

    if (!villaId || !mongoose.Types.ObjectId.isValid(villaId)) {
      return NextResponse.json(
        { success: false, error: "Valid villaId query parameter is required." },
        { status: 400 }
      );
    }

    const now = new Date();
    const year = yearRaw ? parseInt(yearRaw, 10) : now.getUTCFullYear();
    const month = monthRaw ? parseInt(monthRaw, 10) : now.getUTCMonth() + 1;

    const data = await getEffectiveDailyPricesForMonth({
      villaId,
      year,
      month,
    });

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Error fetching pricing data";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json(
        { success: false, error: "Unauthorized access. Admin privileges required." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      villaId,
      type, // "DATE_SPECIFIC" | "SEASONAL" | "WEEKEND_OVERRIDE"
      name,
      pricePerNight,
      startDate,
      endDate,
      dates, // optional array of date strings for multi-date selection bulk update
      priority = 0,
    } = body;

    if (!villaId || !mongoose.Types.ObjectId.isValid(villaId)) {
      return NextResponse.json(
        { success: false, error: "Valid villaId is required." },
        { status: 400 }
      );
    }

    const parsedPrice = Number(pricePerNight);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      return NextResponse.json(
        { success: false, error: "Valid non-negative pricePerNight is required." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const villa = await Villa.findById(villaId);
    if (!villa) {
      return NextResponse.json(
        { success: false, error: "Villa not found." },
        { status: 404 }
      );
    }

    // Handle multi-date selection bulk update
    if (Array.isArray(dates) && dates.length > 0) {
      const createdRules = [];
      for (const dStr of dates) {
        const d = normalizeDateToUTCMidnight(dStr);
        if (isNaN(d.getTime())) continue;

        // Upsert or create date-specific rule for each selected date
        const rule = await VillaPriceRule.findOneAndUpdate(
          {
            villaId: villa._id,
            type: "DATE_SPECIFIC",
            startDate: d,
            endDate: d,
          },
          {
            $set: {
              name: name || `Bulk Date Override`,
              pricePerNight: parsedPrice,
              priority: priority || 1,
            },
          },
          { upsert: true, new: true }
        );
        createdRules.push(rule);
      }

      return NextResponse.json(
        {
          success: true,
          message: `Successfully set price for ${createdRules.length} date(s).`,
          count: createdRules.length,
        },
        { status: 201 }
      );
    }

    if (!startDate) {
      return NextResponse.json(
        { success: false, error: "Start date is required." },
        { status: 400 }
      );
    }

    const sDate = normalizeDateToUTCMidnight(startDate);
    const eDate = endDate ? normalizeDateToUTCMidnight(endDate) : sDate;

    if (isNaN(sDate.getTime()) || isNaN(eDate.getTime())) {
      return NextResponse.json(
        { success: false, error: "Invalid start or end date format." },
        { status: 400 }
      );
    }

    if (sDate.getTime() > eDate.getTime()) {
      return NextResponse.json(
        { success: false, error: "Start date cannot be after end date." },
        { status: 400 }
      );
    }

    const validTypes: PriceRuleType[] = ["DATE_SPECIFIC", "SEASONAL", "WEEKEND_OVERRIDE"];
    const ruleType = validTypes.includes(type) ? type : "DATE_SPECIFIC";

    const newRule = await VillaPriceRule.create({
      villaId: villa._id,
      type: ruleType,
      name: name || (ruleType === "SEASONAL" ? "Seasonal Rate" : "Date Override"),
      startDate: sDate,
      endDate: eDate,
      pricePerNight: parsedPrice,
      priority: Number(priority) || (ruleType === "DATE_SPECIFIC" ? 1 : 0),
    });

    return NextResponse.json(
      {
        success: true,
        message: "Price rule created successfully.",
        data: newRule,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Error creating price rule";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
