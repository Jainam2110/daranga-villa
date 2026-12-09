// lib/booking/overlapQuery.ts
// Helper to build MongoDB query for overlapping bookings, used by availability checks.

import mongoose from "mongoose";

export function buildOverlapBookingQuery(
  villaId: string,
  checkInDate: Date,
  checkOutDate: Date,
  excludeBookingId?: string
): Record<string, unknown> {
  const now = new Date();
  const query: Record<string, unknown> = {
    villaId: mongoose.Types.ObjectId.isValid(villaId)
      ? new mongoose.Types.ObjectId(villaId)
      : villaId,
    checkIn: { $lt: checkOutDate },
    checkOut: { $gt: checkInDate },
    $or: [
      // 1. Definitively confirmed stays
      { status: { $in: ["CONFIRMED", "COMPLETED"] } },
      // 2. Paid or partially paid stays
      { paymentStatus: { $in: ["PAID", "PARTIALLY_PAID"] } },
      // 3. Approved booking requests with an active hold window
      {
        status: "APPROVED",
        paymentStatus: { $ne: "PAID" },
        $or: [
          { paymentHoldExpiresAt: { $exists: false } },
          { paymentHoldExpiresAt: null },
          { paymentHoldExpiresAt: { $gt: now } },
        ],
      },
      // 4. Legacy PENDING bookings with an active hold window (backward compatibility)
      {
        status: "PENDING",
        paymentStatus: { $nin: ["PAID", "PARTIALLY_PAID"] },
        $or: [
          { paymentHoldExpiresAt: { $exists: false } },
          { paymentHoldExpiresAt: null },
          { paymentHoldExpiresAt: { $gt: now } },
        ],
      },
    ],
  };

  if (excludeBookingId && mongoose.Types.ObjectId.isValid(excludeBookingId)) {
    (query as Record<string, unknown> & { _id?: { $ne: mongoose.Types.ObjectId } })._id = {
      $ne: new mongoose.Types.ObjectId(excludeBookingId),
    };
  }

  return query;
}
