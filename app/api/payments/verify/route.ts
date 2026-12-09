import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import { verifyCustomerFromHeader, isBookingOwnedByCustomer } from "@/lib/auth/customer";
import {
  getRazorpayInstance,
  verifyRazorpayPaymentSignature,
} from "@/lib/razorpay";
import { triggerBookingConfirmationEmails } from "@/lib/email";

export async function POST(request: Request) {
  try {
    // 1. Require Authenticated Customer
    const customerAuth = await verifyCustomerFromHeader(request);
    if (!customerAuth) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required to verify payment.",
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

    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = body || {};

    if (!bookingId || typeof bookingId !== "string" || !mongoose.Types.ObjectId.isValid(bookingId)) {
      return NextResponse.json(
        { success: false, error: "Invalid or missing Booking ID." },
        { status: 400 }
      );
    }

    if (
      !razorpay_order_id ||
      typeof razorpay_order_id !== "string" ||
      !razorpay_payment_id ||
      typeof razorpay_payment_id !== "string" ||
      !razorpay_signature ||
      typeof razorpay_signature !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Required Razorpay response fields missing (order_id, payment_id, signature).",
        },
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

    // 4. Validate Customer Ownership
    if (!isBookingOwnedByCustomer(booking, customerAuth.customer)) {
      return NextResponse.json(
        { success: false, error: "You are not authorized to verify this booking." },
        { status: 403 }
      );
    }

    // 5. Reject Cancelled or Expired Bookings
    if (booking.status === "CANCELLED") {
      return NextResponse.json(
        { success: false, error: "Booking is cancelled. Cannot verify payment for cancelled bookings." },
        { status: 409 }
      );
    }

    // 6. Retrieve Expected Razorpay Order ID from Database Record
    if (!booking.razorpayOrderId) {
      return NextResponse.json(
        { success: false, error: "Booking does not have an active Razorpay order reference." },
        { status: 400 }
      );
    }

    if (booking.razorpayOrderId.trim() !== razorpay_order_id.trim()) {
      console.warn(
        `[Payment Verify Mismatch] Client order ${razorpay_order_id} does not match DB order ${booking.razorpayOrderId}`
      );
      return NextResponse.json(
        { success: false, error: "Razorpay Order ID mismatch for this booking." },
        { status: 400 }
      );
    }

    // 7. Prevent Applying Same Payment to Another Booking
    const conflictingBooking = await Booking.findOne({
      $or: [
        { razorpayPaymentId: razorpay_payment_id.trim() },
        { "payments.razorpayPaymentId": razorpay_payment_id.trim() },
      ],
      _id: { $ne: booking._id },
    });

    if (conflictingBooking) {
      console.warn(
        `[Payment Collision] Payment ID ${razorpay_payment_id} was already used on booking ${conflictingBooking._id}`
      );
      return NextResponse.json(
        {
          success: false,
          error: "This payment reference has already been applied to another booking.",
        },
        { status: 409 }
      );
    }

    // 8. Idempotency Check: Safely handle duplicate verification calls for the same booking
    const alreadyRecorded = booking.payments?.some(
      (p) => (p.paymentId || p.razorpayPaymentId) === razorpay_payment_id.trim()
    );

    if (alreadyRecorded) {
      return NextResponse.json(
        {
          success: true,
          message: "Payment has already been verified and recorded for this booking.",
          booking,
        },
        { status: 200 }
      );
    }

    // 9. Server-Side HMAC SHA256 Cryptographic Signature Verification
    const isSignatureValid = verifyRazorpayPaymentSignature({
      orderId: booking.razorpayOrderId,
      paymentId: razorpay_payment_id.trim(),
      signature: razorpay_signature.trim(),
    });

    if (!isSignatureValid) {
      console.warn(`[Payment Signature Failed] Invalid signature for Booking '${bookingId}'.`);
      return NextResponse.json(
        { success: false, error: "Invalid payment signature. Payment verification failed." },
        { status: 400 }
      );
    }

    // 10. Verify Payment Details with Razorpay Gateway SDK
    let razorpay;
    try {
      razorpay = getRazorpayInstance();
    } catch {
      return NextResponse.json(
        { success: false, error: "Payment service is currently unconfigured on the server." },
        { status: 500 }
      );
    }

    let fetchedPayment;
    try {
      fetchedPayment = await razorpay.payments.fetch(razorpay_payment_id.trim());
    } catch (fetchErr: unknown) {
      const errMsg = fetchErr instanceof Error ? fetchErr.message : "Payment fetch failed";
      console.error(`[Razorpay Payment Fetch Error] Payment ${razorpay_payment_id}:`, errMsg);
      return NextResponse.json(
        { success: false, error: "Payment reference not found on Razorpay gateway." },
        { status: 400 }
      );
    }

    if (!fetchedPayment) {
      return NextResponse.json(
        { success: false, error: "Payment reference not found on Razorpay gateway." },
        { status: 400 }
      );
    }

    // Verify order ID, currency, and payment capture status
    if (
      String(fetchedPayment.order_id) !== String(booking.razorpayOrderId) ||
      fetchedPayment.currency !== "INR" ||
      (fetchedPayment.status !== "captured" && fetchedPayment.status !== "authorized")
    ) {
      console.error(`[Payment Gateway Verification Mismatch] Booking ${bookingId}:`, {
        fetchedOrder: fetchedPayment.order_id,
        expectedOrder: booking.razorpayOrderId,
        currency: fetchedPayment.currency,
        fetchedStatus: fetchedPayment.status,
      });

      return NextResponse.json(
        {
          success: false,
          error: "Payment verification failed: Gateway details do not match booking requirements.",
        },
        { status: 400 }
      );
    }

    const paidPaise = Number(fetchedPayment.amount);
    const paidRupees = Math.round(paidPaise / 100);

    // 11. Determine Payment Type & Compute New Amounts
    const currentPaid = booking.amountPaid || 0;
    const totalAmount = booking.totalAmount;
    let paymentType: "ADVANCE" | "FULL" | "BALANCE" = "FULL";

    if (booking.status === "CONFIRMED" && booking.paymentStatus === "PARTIALLY_PAID") {
      paymentType = "BALANCE";
    } else if (paidRupees < totalAmount) {
      paymentType = "ADVANCE";
    } else {
      paymentType = "FULL";
    }

    const newAmountPaid = currentPaid + paidRupees;
    const newRemainingAmount = Math.max(0, totalAmount - newAmountPaid);
    const newPaymentStatus = newRemainingAmount <= 0 ? "PAID" : "PARTIALLY_PAID";
    const newBookingStatus = "CONFIRMED";

    const paymentRecord = {
      paymentType,
      amount: paidRupees,
      amountInPaise: paidPaise,
      razorpayOrderId: razorpay_order_id.trim(),
      razorpayPaymentId: razorpay_payment_id.trim(),
      razorpaySignature: razorpay_signature.trim(),
      status: "PAID" as const,
      paidAt: new Date(),
    };

    const now = new Date();
    const historyItem = {
      status: newBookingStatus,
      changedAt: now,
      changedBy: "Customer / Gateway",
      reason: `Verified ${paymentType} payment of ₹${paidRupees.toLocaleString("en-IN")}. ${newRemainingAmount > 0 ? `Remaining: ₹${newRemainingAmount.toLocaleString("en-IN")}` : "Fully settled."}`,
    };

    // 12. Atomic MongoDB Update
    const updatedBooking = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        status: { $ne: "CANCELLED" },
        "payments.razorpayPaymentId": { $ne: razorpay_payment_id.trim() },
      },
      {
        $set: {
          status: newBookingStatus,
          paymentStatus: newPaymentStatus,
          amountPaid: newAmountPaid,
          remainingAmount: newRemainingAmount,
          razorpayPaymentId: razorpay_payment_id.trim(),
          paymentHoldExpiresAt: undefined, // hold fulfilled and locked into CONFIRMED
        },
        $push: {
          payments: paymentRecord,
          statusHistory: historyItem,
        },
      },
      { new: true }
    );

    if (!updatedBooking) {
      return NextResponse.json(
        { success: false, error: "Payment verification already processed or booking was cancelled." },
        { status: 409 }
      );
    }

    console.log("[Payment Verified & Booking Confirmed]", {
      bookingId: updatedBooking._id.toString(),
      paymentType,
      paidRupees,
      amountPaid: updatedBooking.amountPaid,
      remainingAmount: updatedBooking.remainingAmount,
      paymentStatus: updatedBooking.paymentStatus,
      status: updatedBooking.status,
    });

    // 13. Idempotently Dispatch Booking Confirmation Emails
    try {
      await triggerBookingConfirmationEmails(updatedBooking._id.toString());
    } catch (emailErr) {
      console.error(`[Payment Verify] Email dispatch error:`, emailErr);
    }

    return NextResponse.json(
      {
        success: true,
        message:
          newRemainingAmount > 0
            ? "50% advance payment verified. Booking is now confirmed with remaining balance pending."
            : "Payment verified successfully. Booking is now fully confirmed.",
        booking: updatedBooking,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : "Unexpected server error";
    console.error("Razorpay Payment Verification API Error:", errMessage);

    return NextResponse.json(
      { success: false, error: "Failed to verify payment." },
      { status: 500 }
    );
  }
}
