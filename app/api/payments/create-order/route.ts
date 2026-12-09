import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import { verifyCustomerFromHeader, isBookingOwnedByCustomer } from "@/lib/auth/customer";
import { checkVillaAvailability } from "@/lib/booking/availability";
import { calculateAdvancePayment, calculateRemainingBalance } from "@/lib/booking/pricing";
import { getRazorpayInstance, getRazorpayKeyId } from "@/lib/razorpay";

/**
 * Diagnostic & Health Check Endpoint
 */
export async function GET() {
  const hasKeyId = Boolean(process.env.RAZORPAY_KEY_ID?.trim());
  const hasKeySecret = Boolean(process.env.RAZORPAY_KEY_SECRET?.trim());
  const hasMongoUri = Boolean(process.env.MONGODB_URI?.trim());

  return NextResponse.json({
    status: "ok",
    endpoint: "/api/payments/create-order",
    environment: {
      RAZORPAY_KEY_ID: hasKeyId ? "PRESENT" : "MISSING",
      RAZORPAY_KEY_SECRET: hasKeySecret ? "PRESENT" : "MISSING",
      MONGODB_URI: hasMongoUri ? "PRESENT" : "MISSING",
    },
  });
}

export async function POST(request: Request) {
  try {
    // 1. Require Authenticated Customer
    const customerAuth = await verifyCustomerFromHeader(request);
    if (!customerAuth) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required. Please sign in to initiate payment.",
        },
        { status: 401 }
      );
    }

    // 2. Parse & validate request body
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const { bookingId, paymentOption = "FULL" } = body || {};

    if (!bookingId || typeof bookingId !== "string" || !mongoose.Types.ObjectId.isValid(bookingId)) {
      return NextResponse.json(
        { success: false, error: "Invalid or missing Booking ID." },
        { status: 400 }
      );
    }

    // 3. Connect to Database & Load Booking from MongoDB
    await connectToDatabase();
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return NextResponse.json(
        { success: false, error: `Booking with ID '${bookingId}' was not found.` },
        { status: 404 }
      );
    }

    // 4. Validate Customer Ownership of Booking
    if (!isBookingOwnedByCustomer(booking, customerAuth.customer)) {
      return NextResponse.json(
        { success: false, error: "You are not authorized to access this booking." },
        { status: 403 }
      );
    }

    // Bind customer ID if not already bound
    if (!booking.customerId && customerAuth.customer._id) {
      booking.customerId = customerAuth.customer._id as mongoose.Types.ObjectId;
      await booking.save();
    }

    // 5. Validate Booking Lifecycle State
    if (booking.status === "PENDING_APPROVAL") {
      return NextResponse.json(
        {
          success: false,
          error:
            "Your booking request is currently pending admin approval. Payments can only be processed after approval.",
          code: "AWAITING_APPROVAL",
        },
        { status: 409 }
      );
    }

    if (booking.status === "REJECTED") {
      return NextResponse.json(
        {
          success: false,
          error: `This booking request was not approved: ${booking.rejectionReason || "Unavailable"}.`,
          code: "BOOKING_REJECTED",
        },
        { status: 409 }
      );
    }

    if (booking.status === "CANCELLED") {
      return NextResponse.json(
        {
          success: false,
          error: "Booking is cancelled. Orders cannot be created for cancelled bookings.",
          code: "BOOKING_CANCELLED",
        },
        { status: 409 }
      );
    }

    if (booking.status === "EXPIRED") {
      return NextResponse.json(
        {
          success: false,
          error: "Your payment reservation hold has expired. Please submit a new booking request.",
          code: "HOLD_EXPIRED",
        },
        { status: 409 }
      );
    }

    if (booking.status === "COMPLETED") {
      return NextResponse.json(
        { success: false, error: "Booking is already completed." },
        { status: 409 }
      );
    }

    if (booking.paymentStatus === "PAID") {
      return NextResponse.json(
        { success: false, error: "Booking has already been fully paid for." },
        { status: 409 }
      );
    }

    // 6. Validate Hold Expiry for APPROVED bookings
    if (booking.status === "APPROVED") {
      if (
        booking.paymentHoldExpiresAt &&
        new Date(booking.paymentHoldExpiresAt).getTime() <= Date.now()
      ) {
        booking.status = "EXPIRED";
        if (!booking.statusHistory) booking.statusHistory = [];
        booking.statusHistory.push({
          status: "EXPIRED",
          changedAt: new Date(),
          changedBy: "System",
          reason: "Payment hold window elapsed before checkout completion",
        });
        await booking.save();

        return NextResponse.json(
          {
            success: false,
            error:
              "Your 24-hour reservation hold window has expired. Please submit a new booking request.",
            code: "HOLD_EXPIRED",
          },
          { status: 409 }
        );
      }
    }

    // 7. Validate Booking Dates and Availability
    const availability = await checkVillaAvailability({
      villaId: booking.villaId.toString(),
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      guests: booking.guests,
      excludeBookingId: booking._id.toString(),
      allowPastDatesForAdmin: false,
    });

    if (!availability.available) {
      return NextResponse.json(
        {
          success: false,
          error: availability.error || "The selected dates are no longer available.",
          code: availability.errorCode || "DATE_UNAVAILABLE",
        },
        { status: 409 }
      );
    }

    // 8. Independently Calculate Payable Amount on Server (Never trust client)
    let amountToPay = 0;
    let effectivePaymentType: "ADVANCE" | "FULL" | "BALANCE" = "FULL";

    if (booking.status === "CONFIRMED" && booking.paymentStatus === "PARTIALLY_PAID") {
      // Remaining Balance Payment
      const remaining = calculateRemainingBalance(
        booking.totalAmount,
        booking.amountPaid || 0
      );
      if (remaining <= 0) {
        return NextResponse.json(
          { success: false, error: "No outstanding balance remaining on this booking." },
          { status: 409 }
        );
      }
      amountToPay = remaining;
      effectivePaymentType = "BALANCE";
    } else {
      // First Payment (APPROVED status)
      if (paymentOption === "ADVANCE") {
        amountToPay = calculateAdvancePayment(booking.totalAmount);
        effectivePaymentType = "ADVANCE";
        booking.paymentOptionSelected = "ADVANCE";
      } else {
        amountToPay = booking.totalAmount;
        effectivePaymentType = "FULL";
        booking.paymentOptionSelected = "FULL";
      }
    }

    const amountInPaise = Math.round(amountToPay * 100);
    if (!Number.isInteger(amountInPaise) || amountInPaise <= 0) {
      return NextResponse.json(
        { success: false, error: "Calculated payment amount is invalid." },
        { status: 400 }
      );
    }

    // 9. Load Razorpay SDK and Public Key
    let razorpay;
    let keyId;
    try {
      razorpay = getRazorpayInstance();
      keyId = getRazorpayKeyId();
    } catch (configErr: unknown) {
      const msg = configErr instanceof Error ? configErr.message : "Razorpay config error";
      console.error("Razorpay Configuration Failure:", msg);
      return NextResponse.json(
        {
          success: false,
          error: "Payment service is currently unavailable on the server.",
        },
        { status: 500 }
      );
    }

    // 10. Idempotency Check: Reuse existing active Razorpay order if present, matching amount, and not paid
    if (booking.razorpayOrderId) {
      try {
        const existingOrder = await razorpay.orders.fetch(booking.razorpayOrderId);
        if (existingOrder) {
          if (existingOrder.status === "paid") {
            return NextResponse.json(
              {
                success: false,
                error: "This order has already been paid for. Please refresh the page.",
              },
              { status: 409 }
            );
          }

          if (
            (existingOrder.status === "created" || existingOrder.status === "attempted") &&
            Number(existingOrder.amount) === amountInPaise &&
            existingOrder.currency === "INR"
          ) {
            console.log(
              `[Razorpay Order Reused] Order ${existingOrder.id} (${effectivePaymentType}) for booking ${booking._id}`
            );
            return NextResponse.json(
              {
                success: true,
                order: {
                  id: existingOrder.id,
                  amount: Number(existingOrder.amount),
                  currency: existingOrder.currency,
                },
                keyId,
                paymentOption: effectivePaymentType,
                amountToPay,
                totalAmount: booking.totalAmount,
                remainingAmount:
                  effectivePaymentType === "ADVANCE"
                    ? booking.totalAmount - amountToPay
                    : 0,
              },
              { status: 200 }
            );
          }
        }
      } catch (orderFetchErr: unknown) {
        const fetchMsg =
          orderFetchErr instanceof Error ? orderFetchErr.message : "Fetch order error";
        console.warn(`Existing Razorpay order could not be reused:`, fetchMsg);
      }
    }

    // 11. Create New Razorpay Order in INR
    const receipt = `d_${effectivePaymentType.toLowerCase().slice(0, 3)}_${booking._id.toString()}`.slice(
      0,
      40
    );

    const notes = {
      bookingId: booking._id.toString(),
      villaId: booking.villaId ? booking.villaId.toString() : "",
      customerId: customerAuth.customer._id ? customerAuth.customer._id.toString() : "",
      paymentType: effectivePaymentType,
      amountToPay: String(amountToPay),
    };

    let razorpayOrder;
    try {
      razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt,
        notes,
      });
    } catch (orderCreateErr: unknown) {
      const errObj = orderCreateErr as {
        statusCode?: number;
        error?: { code?: string; description?: string };
        message?: string;
      };

      const statusCode = errObj?.statusCode || 500;
      const errorCode = errObj?.error?.code || "ORDER_CREATION_FAILED";
      const errorDescription =
        errObj?.error?.description || errObj?.message || "Razorpay API order creation failed";

      console.error("[Razorpay Order Create Error]", {
        bookingId: booking._id.toString(),
        statusCode,
        errorCode,
        errorDescription,
      });

      return NextResponse.json(
        {
          success: false,
          error: "Failed to initiate payment gateway order.",
          code: errorCode,
        },
        { status: statusCode >= 400 && statusCode < 600 ? statusCode : 500 }
      );
    }

    if (!razorpayOrder || !razorpayOrder.id) {
      return NextResponse.json(
        { success: false, error: "Failed to create order with Razorpay." },
        { status: 500 }
      );
    }

    // 12. Store active Razorpay Order ID on Booking
    booking.razorpayOrderId = razorpayOrder.id;
    await booking.save();

    console.log("[Razorpay Order Created]", {
      orderId: razorpayOrder.id,
      bookingId: booking._id.toString(),
      paymentType: effectivePaymentType,
      amountInPaise,
    });

    return NextResponse.json(
      {
        success: true,
        order: {
          id: razorpayOrder.id,
          amount: Number(razorpayOrder.amount),
          currency: razorpayOrder.currency,
        },
        keyId,
        paymentOption: effectivePaymentType,
        amountToPay,
        totalAmount: booking.totalAmount,
        remainingAmount:
          effectivePaymentType === "ADVANCE" ? booking.totalAmount - amountToPay : 0,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : "Unexpected server error";
    console.error("Razorpay Create Order API Error:", errMessage);

    return NextResponse.json(
      { success: false, error: "Failed to process payment order creation." },
      { status: 500 }
    );
  }
}
