import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import PaymentWebhookEvent from "@/models/PaymentWebhookEvent";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { triggerBookingConfirmationEmails } from "@/lib/email";

export async function POST(request: Request) {
  try {
    // 1. Read Raw String Body for Cryptographic HMAC SHA256 Verification
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    if (!signature) {
      console.warn("[Razorpay Webhook] Missing x-razorpay-signature header.");
      return NextResponse.json(
        { success: false, error: "Missing x-razorpay-signature header." },
        { status: 400 }
      );
    }

    // 2. Verify HMAC SHA256 Webhook Signature with RAZORPAY_WEBHOOK_SECRET
    let isSignatureValid = false;
    try {
      isSignatureValid = verifyRazorpayWebhookSignature({
        rawBody,
        signature: signature.trim(),
      });
    } catch (configErr: unknown) {
      const msg = configErr instanceof Error ? configErr.message : "Webhook config error";
      console.error("[Razorpay Webhook Configuration Error]", msg);
      return NextResponse.json(
        { success: false, error: "Webhook service is unconfigured on the server." },
        { status: 500 }
      );
    }

    if (!isSignatureValid) {
      console.warn("[Razorpay Webhook] Invalid signature received.");
      return NextResponse.json(
        { success: false, error: "Invalid webhook signature." },
        { status: 400 }
      );
    }

    // 3. Parse Event Payload
    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      console.warn("[Razorpay Webhook] Invalid JSON payload received.");
      return NextResponse.json(
        { success: false, error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const eventType = event?.event || "unknown";
    const paymentEntity = event?.payload?.payment?.entity;
    const orderEntity = event?.payload?.order?.entity;

    const orderId = paymentEntity?.order_id || orderEntity?.id;
    const paymentId = paymentEntity?.id;
    const amountInPaise = paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount;
    const currency = paymentEntity?.currency || orderEntity?.currency;

    const eventId =
      request.headers.get("x-razorpay-event-id") ||
      event?.event_id ||
      event?.id ||
      (orderId && eventType ? `${eventType}_${orderId}_${paymentId || ""}` : null);

    if (!eventId) {
      console.warn("[Razorpay Webhook] Could not determine event ID from webhook payload.");
      return NextResponse.json(
        { success: false, error: "Unable to identify event." },
        { status: 400 }
      );
    }

    // 4. Webhook Idempotency: Prevent processing duplicate event deliveries
    await connectToDatabase();

    try {
      await PaymentWebhookEvent.create({
        eventId,
        eventType,
      });
    } catch (dbErr: unknown) {
      const code = (dbErr as { code?: number })?.code;
      if (code === 11000) {
        console.log(`[Razorpay Webhook] Duplicate event already processed: ${eventId}`);
        return NextResponse.json(
          { status: "ok", message: "Event already processed." },
          { status: 200 }
        );
      }
      console.error("[Razorpay Webhook Event DB Error]:", dbErr);
    }

    console.log("[Razorpay Webhook Event Received]", {
      eventId,
      eventType,
      orderId,
      paymentId,
      amountInPaise,
      currency,
    });

    // 5. Handle Successful Payment Events (payment.captured, order.paid, payment.authorized)
    if (
      eventType === "payment.captured" ||
      eventType === "order.paid" ||
      eventType === "payment.authorized"
    ) {
      if (orderId) {
        const booking = await Booking.findOne({ razorpayOrderId: orderId });

        if (!booking) {
          console.warn(`[Razorpay Webhook] No booking found with razorpayOrderId '${orderId}'.`);
          return NextResponse.json(
            { status: "ok", message: "No matching booking found for order ID." },
            { status: 200 }
          );
        }

        if (booking.status === "CANCELLED") {
          console.warn(`[Razorpay Webhook] Booking ${booking._id} is CANCELLED. Payment ignored.`);
          return NextResponse.json(
            { status: "ok", message: "Booking is cancelled. Event ignored." },
            { status: 200 }
          );
        }

        // Validate currency
        if (currency !== "INR") {
          console.error(`[Razorpay Webhook Currency Mismatch] Currency is not INR: ${currency}`);
          return NextResponse.json(
            { status: "ok", message: "Currency mismatch." },
            { status: 200 }
          );
        }

        // Check if this paymentId was already applied to another booking
        if (paymentId) {
          const conflictingBooking = await Booking.findOne({
            $or: [
              { razorpayPaymentId: paymentId },
              { "payments.razorpayPaymentId": paymentId },
            ],
            _id: { $ne: booking._id },
          });

          if (conflictingBooking) {
            console.error(`[Razorpay Webhook Collision] Payment ${paymentId} already on ${conflictingBooking._id}`);
            return NextResponse.json(
              { status: "ok", message: "Payment ID already applied to another booking." },
              { status: 200 }
            );
          }
        }

        // Idempotency: check if payment record already in booking.payments
        const alreadyRecorded = booking.payments?.some(
          (p) => (p.paymentId || p.razorpayPaymentId) === paymentId
        );

        if (!alreadyRecorded) {
          const paidRupees = Math.round(Number(amountInPaise) / 100);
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
            amountInPaise: Number(amountInPaise),
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentId || `webhook_pay_${Date.now()}`,
            status: "PAID" as const,
            paidAt: new Date(),
          };

          const now = new Date();
          const historyItem = {
            status: newBookingStatus,
            changedAt: now,
            changedBy: "Razorpay Webhook",
            reason: `Webhook received ${eventType}: recorded ${paymentType} payment of ₹${paidRupees.toLocaleString("en-IN")}.`,
          };

          await Booking.updateOne(
            {
              _id: booking._id,
              status: { $ne: "CANCELLED" },
              ...(paymentId ? { "payments.razorpayPaymentId": { $ne: paymentId } } : {}),
            },
            {
              $set: {
                status: newBookingStatus,
                paymentStatus: newPaymentStatus,
                amountPaid: newAmountPaid,
                remainingAmount: newRemainingAmount,
                ...(paymentId ? { razorpayPaymentId: paymentId } : {}),
                paymentHoldExpiresAt: undefined,
              },
              $push: {
                payments: paymentRecord,
                statusHistory: historyItem,
              },
            }
          );

          console.log(`[Razorpay Webhook] Successfully processed payment for booking ${booking._id}`);
          await triggerBookingConfirmationEmails(booking._id.toString());
        }
      }
    }

    // 6. Handle Payment Failure Events (payment.failed)
    if (eventType === "payment.failed") {
      if (orderId) {
        const booking = await Booking.findOne({ razorpayOrderId: orderId });

        if (booking) {
          // Never downgrade an already PAID, PARTIALLY_PAID, or CONFIRMED booking due to a delayed failure event!
          if (
            booking.paymentStatus === "PAID" ||
            booking.paymentStatus === "PARTIALLY_PAID" ||
            booking.status === "CONFIRMED"
          ) {
            console.log(
              `[Razorpay Webhook] Ignored delayed payment.failed event for confirmed booking ${booking._id}.`
            );
          } else {
            // Keep status but record failure in history
            await Booking.updateOne(
              {
                _id: booking._id,
                paymentStatus: "UNPAID",
              },
              {
                $push: {
                  statusHistory: {
                    status: booking.status,
                    changedAt: new Date(),
                    changedBy: "Razorpay Webhook",
                    reason: `Payment attempt failed on gateway (Event: ${eventId})`,
                  },
                },
              }
            );
            console.log(`[Razorpay Webhook] Recorded failed payment attempt on booking ${booking._id}.`);
          }
        }
      }
    }

    return NextResponse.json(
      { status: "ok", message: "Webhook event processed." },
      { status: 200 }
    );
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : "Webhook error";
    console.error("Razorpay Webhook Error:", errMessage);

    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
