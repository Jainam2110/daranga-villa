import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import User from "@/models/User";
import {
  checkVillaAvailability,
  normalizeDateToUTCMidnight,
} from "@/lib/booking/availability";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      villaId,
      guestName,
      guestEmail,
      guestPhone,
      checkIn,
      checkOut,
      guests,
      customerId,
      notes,
    } = body;

    // 1. Basic Server-side Input Validation
    if (
      !villaId ||
      !guestName ||
      !guestEmail ||
      !guestPhone ||
      !checkIn ||
      !checkOut ||
      guests === undefined
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Required fields missing: villaId, guestName, guestEmail, guestPhone, checkIn, checkOut, and guests are required.",
        },
        { status: 400 }
      );
    }

    if (typeof guestName !== "string" || !guestName.trim()) {
      return NextResponse.json(
        { success: false, error: "Guest name must be a non-empty string." },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(guestEmail.trim())) {
      return NextResponse.json(
        { success: false, error: "Guest email format is invalid." },
        { status: 400 }
      );
    }

    const parsedGuests = Number(guests);
    if (isNaN(parsedGuests) || parsedGuests < 1) {
      return NextResponse.json(
        { success: false, error: "Guest count must be at least 1." },
        { status: 400 }
      );
    }

    // 2. Server-side Pre-Insert Availability & Dynamic Pricing Calculation
    const availability = await checkVillaAvailability({
      villaId,
      checkIn,
      checkOut,
      guests: parsedGuests,
    });

    if (!availability.available) {
      let statusCode = 409;
      if (availability.errorCode === "VILLA_NOT_FOUND") {
        statusCode = 404;
      } else if (
        availability.errorCode === "INVALID_DATES" ||
        availability.errorCode === "SAME_DATE" ||
        availability.errorCode === "PAST_DATE" ||
        availability.errorCode === "EXCEEDS_CAPACITY"
      ) {
        statusCode = 400;
      }

      return NextResponse.json(
        {
          success: false,
          error: availability.error || "Selected dates are not available for booking.",
          availability,
        },
        { status: statusCode }
      );
    }

    // 3. Price Authority: Total amount and nightly rates calculated on server
    // We NEVER trust frontend-supplied prices.
    const serverTotalAmount = availability.totalAmount;
    const checkInDate = normalizeDateToUTCMidnight(checkIn);
    const checkOutDate = normalizeDateToUTCMidnight(checkOut);

    await connectToDatabase();

    let resolvedCustomerId =
      customerId && mongoose.Types.ObjectId.isValid(customerId)
        ? new mongoose.Types.ObjectId(customerId)
        : undefined;

    if (!resolvedCustomerId && guestEmail) {
      const existingUser = await User.findOne({
        email: guestEmail.trim().toLowerCase(),
      }).lean();
      if (existingUser && existingUser._id) {
        resolvedCustomerId = existingUser._id as mongoose.Types.ObjectId;
      }
    }

    const now = new Date();

    // 4. Create Booking Document in PENDING_APPROVAL status
    const newBooking = await Booking.create({
      villaId: new mongoose.Types.ObjectId(villaId),
      customerId: resolvedCustomerId,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim().toLowerCase(),
      guestPhone: guestPhone.trim(),
      checkIn: checkInDate,
      checkOut: checkOutDate,
      guests: parsedGuests,
      totalAmount: serverTotalAmount,
      amountPaid: 0,
      remainingAmount: serverTotalAmount,
      nightlyRates: availability.nightlyRates || [],
      source: "WEBSITE",
      status: "PENDING_APPROVAL",
      paymentStatus: "UNPAID",
      statusHistory: [
        {
          status: "PENDING_APPROVAL",
          changedAt: now,
          changedBy: "Guest",
          reason: "Booking request submitted awaiting admin approval",
        },
      ],
      notes: notes ? String(notes).trim() : "",
    });

    return NextResponse.json(
      {
        success: true,
        message: "Booking request submitted successfully. Awaiting admin approval.",
        data: newBooking,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Failed to create booking request";

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
      },
      { status: 500 }
    );
  }
}
