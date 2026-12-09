import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import VillaPriceRule from "@/models/VillaPriceRule";
import { normalizeDateToUTCMidnight } from "@/lib/booking/availability";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json(
        { success: false, error: "Unauthorized access. Admin privileges required." },
        { status: 401 }
      );
    }

    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid rule ID format." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { name, pricePerNight, startDate, endDate, priority } = body;

    await connectToDatabase();
    const rule = await VillaPriceRule.findById(id);
    if (!rule) {
      return NextResponse.json(
        { success: false, error: "Price rule not found." },
        { status: 404 }
      );
    }

    if (name !== undefined) rule.name = String(name).trim();
    if (pricePerNight !== undefined) {
      const p = Number(pricePerNight);
      if (isNaN(p) || p < 0) {
        return NextResponse.json(
          { success: false, error: "Price per night must be non-negative." },
          { status: 400 }
        );
      }
      rule.pricePerNight = p;
    }
    if (startDate) {
      const s = normalizeDateToUTCMidnight(startDate);
      if (!isNaN(s.getTime())) rule.startDate = s;
    }
    if (endDate) {
      const e = normalizeDateToUTCMidnight(endDate);
      if (!isNaN(e.getTime())) rule.endDate = e;
    }
    if (priority !== undefined) {
      rule.priority = Number(priority) || 0;
    }

    await rule.save();

    return NextResponse.json({
      success: true,
      message: "Price rule updated successfully.",
      data: rule,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Error updating price rule";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json(
        { success: false, error: "Unauthorized access. Admin privileges required." },
        { status: 401 }
      );
    }

    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid rule ID format." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const deleted = await VillaPriceRule.findByIdAndDelete(id);

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Price rule not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Price rule removed successfully. Date reverted to fallback price.",
      data: deleted,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Error deleting price rule";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
