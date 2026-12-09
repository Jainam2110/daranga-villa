import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";

/**
 * Server-side helper to safely update expired holds:
 * - APPROVED bookings whose payment hold window has passed -> EXPIRED
 * - Legacy PENDING bookings whose payment hold window has passed -> EXPIRED / CANCELLED
 *
 * Note: Availability logic does NOT rely on this running to free inventory
 * (availability query already filters out expired holds automatically using $gt: now),
 * but this cleans up database records for administrative reporting and audit integrity.
 */
export async function expirePendingBookings() {
  try {
    await connectToDatabase();
    const now = new Date();

    // 1. Expire approved requests whose hold window has elapsed
    const approvedExpiredResult = await Booking.updateMany(
      {
        status: "APPROVED",
        paymentStatus: { $in: ["UNPAID", "PENDING"] },
        paymentHoldExpiresAt: { $lte: now },
      },
      {
        $set: {
          status: "EXPIRED",
        },
        $push: {
          statusHistory: {
            status: "EXPIRED",
            changedAt: now,
            changedBy: "System Expiry Daemon",
            reason: "Reservation payment hold window elapsed before checkout completion",
          },
        },
      }
    );

    // 2. Expire legacy PENDING bookings
    const pendingExpiredResult = await Booking.updateMany(
      {
        status: "PENDING",
        paymentStatus: { $in: ["UNPAID", "PENDING"] },
        paymentHoldExpiresAt: { $lte: now },
      },
      {
        $set: {
          status: "EXPIRED",
        },
        $push: {
          statusHistory: {
            status: "EXPIRED",
            changedAt: now,
            changedBy: "System Expiry Daemon",
            reason: "Reservation hold window expired",
          },
        },
      }
    );

    return {
      acknowledged: true,
      modifiedCount:
        (approvedExpiredResult.modifiedCount || 0) + (pendingExpiredResult.modifiedCount || 0),
      approvedExpired: approvedExpiredResult.modifiedCount || 0,
      pendingExpired: pendingExpiredResult.modifiedCount || 0,
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Error expiring pending bookings";
    console.error("expirePendingBookings failed:", msg);
    return { acknowledged: false, matchedCount: 0, modifiedCount: 0, error: msg };
  }
}
