import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import { triggerBookingRejectionEmail } from "@/lib/email";

export async function POST(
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
        { success: false, error: "Invalid booking ID format." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { rejectionReason } = body || {};

    const reasonText =
      typeof rejectionReason === "string" && rejectionReason.trim()
        ? rejectionReason.trim()
        : "Villa residence unavailable for requested dates.";

    await connectToDatabase();
    const booking = await Booking.findById(id);

    if (!booking) {
      return NextResponse.json(
        { success: false, error: "Booking request not found." },
        { status: 404 }
      );
    }

    if (booking.status === "CONFIRMED") {
      return NextResponse.json(
        {
          success: false,
          error: "Cannot reject a confirmed and paid booking. Please use cancellation or refund flow.",
        },
        { status: 409 }
      );
    }

    const now = new Date();

    // 1. Update Booking Status to REJECTED & release inventory
    booking.status = "REJECTED";
    booking.rejectionReason = reasonText;
    booking.paymentHoldExpiresAt = undefined;

    booking.adminApproval = {
      ...booking.adminApproval,
      rejectedAt: now,
      rejectedBy: admin.email,
      rejectionReason: reasonText,
    };

    if (!booking.statusHistory) {
      booking.statusHistory = [];
    }

    booking.statusHistory.push({
      status: "REJECTED",
      changedAt: now,
      changedBy: admin.email,
      reason: reasonText,
    });

    await booking.save();

    // 2. Dispatch customer rejection notification email
    try {
      await triggerBookingRejectionEmail(booking._id.toString(), reasonText);
    } catch (emailErr) {
      console.error("[Email Notification Error on Rejection]:", emailErr);
    }

    const populatedBooking = await Booking.findById(booking._id)
      .populate("villaId", "name title slug location pricePerNight images heroImage address city")
      .lean();

    return NextResponse.json({
      success: true,
      message: "Booking request rejected and inventory released successfully.",
      data: populatedBooking,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Error rejecting booking";
    console.error("Reject Booking Route Error:", msg);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
