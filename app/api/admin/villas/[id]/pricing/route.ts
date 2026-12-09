import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import Villa from "@/models/Villa";

export async function PATCH(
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
        { success: false, error: "Invalid Villa ID format." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { pricePerNight, weekendPricePerNight } = body;

    await connectToDatabase();
    const villa = await Villa.findById(id);
    if (!villa) {
      return NextResponse.json(
        { success: false, error: "Villa not found." },
        { status: 404 }
      );
    }

    if (pricePerNight !== undefined) {
      const p = Number(pricePerNight);
      if (isNaN(p) || p <= 0) {
        return NextResponse.json(
          { success: false, error: "Base nightly price must be greater than zero." },
          { status: 400 }
        );
      }
      villa.pricePerNight = p;
    }

    if (weekendPricePerNight !== undefined) {
      if (weekendPricePerNight === null || weekendPricePerNight === 0 || weekendPricePerNight === "") {
        villa.weekendPricePerNight = undefined;
      } else {
        const wp = Number(weekendPricePerNight);
        if (isNaN(wp) || wp < 0) {
          return NextResponse.json(
            { success: false, error: "Weekend price must be non-negative." },
            { status: 400 }
          );
        }
        villa.weekendPricePerNight = wp;
      }
    }

    await villa.save();

    return NextResponse.json({
      success: true,
      message: "Villa pricing updated successfully.",
      data: {
        _id: villa._id,
        name: villa.name,
        pricePerNight: villa.pricePerNight,
        weekendPricePerNight: villa.weekendPricePerNight,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Error updating villa pricing";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
