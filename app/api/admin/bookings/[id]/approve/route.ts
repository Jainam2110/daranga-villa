import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import {
  checkVillaAvailability,
  calculateApprovalHoldExpiry,
} from "@/lib/booking/availability";
import { triggerBookingApprovalEmail } from "@/lib/email";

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

    await connectToDatabase();
    const booking = await Booking.findById(id);

    if (!booking) {
      return NextResponse.json(
        { success: false, error: "Booking request not found." },
        { status: 404 }
      );
    }

    // Idempotent check
    if (booking.status === "APPROVED") {
      return NextResponse.json({
        success: true,
        message: "Booking is already approved.",
        data: booking,
      });
    }

    if (booking.status === "CONFIRMED") {
      return NextResponse.json(
        { success: false, error: "Booking is already confirmed and paid." },
        { status: 409 }
      );
    }

    if (booking.status === "CANCELLED" || booking.status === "REJECTED" || booking.status === "EXPIRED") {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot approve a booking in '${booking.status}' state. Customer must submit a new request.`,
        },
        { status: 409 }
      );
    }

    // 1. REVALIDATE AVAILABILITY at approval time!
    // Prevents overlapping approvals for the same villa and dates!
    const availability = await checkVillaAvailability({
      villaId: booking.villaId.toString(),
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      guests: booking.guests,
      excludeBookingId: booking._id.toString(),
      allowPastDatesForAdmin: true,
    });

    if (!availability.available) {
      return NextResponse.json(
        {
          success: false,
          error:
            availability.error ||
            "Cannot approve: The selected dates have become unavailable due to a conflicting confirmed or held booking.",
          code: availability.errorCode || "DATE_UNAVAILABLE",
        },
        { status: 409 }
      );
    }

    // 2. Establish a defined reservation hold expiry policy (24 hours by default)
    const holdExpiresAt = calculateApprovalHoldExpiry();
    const now = new Date();

    booking.status = "APPROVED";
    booking.paymentHoldExpiresAt = holdExpiresAt;
    booking.adminApproval = {
      approvedAt: now,
      approvedBy: admin.email,
    };

    if (!booking.statusHistory) {
      booking.statusHistory = [];
    }

    booking.statusHistory.push({
      status: "APPROVED",
      changedAt: now,
      changedBy: admin.email,
      reason: "Booking request approved by admin. 24-hour payment hold initiated.",
    });

    await booking.save();

    // 3. Dispatch customer approval notification email
    try {
      await triggerBookingApprovalEmail(booking._id.toString());
    } catch (emailErr) {
      console.error("[Email Notification Error on Approval]:", emailErr);
    }

    const populatedBooking = await Booking.findById(booking._id)
      .populate("villaId", "name title slug location pricePerNight images heroImage address city")
      .lean();

    return NextResponse.json({
      success: true,
      message: "Booking request approved successfully. Customer notified to proceed with payment.",
      data: populatedBooking,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Error approving booking";
    console.error("Approve Booking Route Error:", msg);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
