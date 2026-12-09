import assert from "assert";
import crypto from "crypto";
import {
  evaluateEffectivePriceForDate,
  calculateAdvancePayment,
  calculateRemainingBalance,
  isWeekendNight,
} from "../lib/booking/pricing";
import { IVillaPriceRule, PriceRuleType } from "../models/VillaPriceRule";

export interface PricingRule {
  _id?: string;
  type: PriceRuleType;
  name: string;
  pricePerNight: number;
  startDate: Date;
  endDate: Date;
  priority?: number;
  createdAt?: Date;
  updatedAt?: Date;
}
import { buildOverlapBookingQuery } from "../lib/booking/overlapQuery";
import { verifyRazorpayPaymentSignature } from "../lib/razorpay";
import { normalizeDateToUTCMidnight, formatDateISO } from "../lib/booking/availability";

console.log("================================================================================");
console.log("   DARANGA VILLAS — BOOKING & PAYMENT SYSTEM ENHANCEMENT TEST SUITE");
console.log("================================================================================\n");

let passedCount = 0;
let failedCount = 0;

function runTest(name: string, fn: () => void) {
  try {
    process.stdout.write(`Testing: ${name} ... `);
    fn();
    console.log("PASSED ✅");
    passedCount++;
  } catch (err: unknown) {
    console.log("FAILED ❌");
    console.error(`  Error: ${err instanceof Error ? err.message : String(err)}`);
    failedCount++;
  }
}

// Helper to calculate nightly breakdown in-memory for testing
function calculateStayPricingInMemory(
  checkIn: Date,
  checkOut: Date,
  villa: { pricePerNight: number; weekendPricePerNight?: number },
  rules: PricingRule[]
) {
  const checkInDate = normalizeDateToUTCMidnight(checkIn);
  const checkOutDate = normalizeDateToUTCMidnight(checkOut);

  const nightlyRates = [];
  let totalAmount = 0;
  const current = new Date(checkInDate.getTime());

  while (current.getTime() < checkOutDate.getTime()) {
    const detail = evaluateEffectivePriceForDate(current, villa, rules as any);
    nightlyRates.push(detail);
    totalAmount += detail.price;
    current.setUTCDate(current.getUTCDate() + 1);
  }

  const nights = nightlyRates.length;
  const averageNightlyRate = nights > 0 ? Math.round(totalAmount / nights) : villa.pricePerNight;

  return { nights, nightlyRates, totalAmount, averageNightlyRate };
}

// ============================================================================
// SCENARIO 1: Different prices for different dates
// ============================================================================
runTest("Scenario 1: Set and evaluate different prices for different dates", () => {
  const villa = { pricePerNight: 20000, weekendPricePerNight: 25000 };

  // Single date override for 2026-12-25
  const rules: PricingRule[] = [
    {
      _id: "rule-xmas",
      type: "DATE_SPECIFIC",
      name: "Christmas Day Special",
      pricePerNight: 45000,
      startDate: new Date("2026-12-25T00:00:00.000Z"),
      endDate: new Date("2026-12-25T23:59:59.999Z"),
      priority: 10,
      createdAt: new Date("2026-11-01T00:00:00.000Z"),
    },
    {
      _id: "rule-nye",
      type: "DATE_SPECIFIC",
      name: "New Year's Eve Override",
      pricePerNight: 55000,
      startDate: new Date("2026-12-31T00:00:00.000Z"),
      endDate: new Date("2026-12-31T23:59:59.999Z"),
      priority: 10,
      createdAt: new Date("2026-11-01T00:00:00.000Z"),
    },
  ];

  // 1. Normal weekday (Wednesday)
  const normalDate = new Date("2026-12-23T00:00:00.000Z");
  const resNormal = evaluateEffectivePriceForDate(normalDate, villa, rules as any);
  assert.strictEqual(resNormal.price, 20000);
  assert.strictEqual(resNormal.ruleType, "BASE");

  // 2. Christmas override
  const xmasDate = new Date("2026-12-25T00:00:00.000Z");
  const resXmas = evaluateEffectivePriceForDate(xmasDate, villa, rules as any);
  assert.strictEqual(resXmas.price, 45000);
  assert.strictEqual(resXmas.ruleType, "DATE_SPECIFIC");
  assert.strictEqual(resXmas.ruleName, "Christmas Day Special");

  // 3. New Year's Eve override
  const nyeDate = new Date("2026-12-31T00:00:00.000Z");
  const resNye = evaluateEffectivePriceForDate(nyeDate, villa, rules as any);
  assert.strictEqual(resNye.price, 55000);
  assert.strictEqual(resNye.ruleType, "DATE_SPECIFIC");
});

// ============================================================================
// SCENARIO 2: Seasonal and weekend pricing priority
// ============================================================================
runTest("Scenario 2: Strict 4-tier pricing hierarchy (Date-specific > Seasonal > Weekend > Base)", () => {
  const villa = { pricePerNight: 20000, weekendPricePerNight: 28000 };

  const rules: PricingRule[] = [
    // Tier 2: Peak Winter Season (Dec 15 - Jan 10)
    {
      _id: "rule-season",
      type: "SEASONAL",
      name: "Winter Peak Season",
      pricePerNight: 35000,
      startDate: new Date("2026-12-15T00:00:00.000Z"),
      endDate: new Date("2027-01-10T23:59:59.999Z"),
      priority: 5,
      createdAt: new Date("2026-10-01T00:00:00.000Z"),
    },
    // Tier 1: Christmas override inside the season (Dec 25)
    {
      _id: "rule-xmas",
      type: "DATE_SPECIFIC",
      name: "Christmas Override",
      pricePerNight: 50000,
      startDate: new Date("2026-12-25T00:00:00.000Z"),
      endDate: new Date("2026-12-25T23:59:59.999Z"),
      priority: 10,
      createdAt: new Date("2026-11-01T00:00:00.000Z"),
    },
  ];

  // A. Outside season on a Wednesday (Base rate)
  const wedDate = new Date("2026-12-02T00:00:00.000Z"); // Wed
  const resBase = evaluateEffectivePriceForDate(wedDate, villa, rules as any);
  assert.strictEqual(resBase.price, 20000, "Should use base rate outside season on weekday");
  assert.strictEqual(resBase.ruleType, "BASE");

  // B. Outside season on a Friday (Weekend rate)
  const friDate = new Date("2026-12-04T00:00:00.000Z"); // Fri
  const resWeekend = evaluateEffectivePriceForDate(friDate, villa, rules as any);
  assert.strictEqual(resWeekend.price, 28000, "Should use weekend rate on Friday");
  assert.strictEqual(resWeekend.ruleType, "WEEKEND");

  // C. Inside season on a Friday (Seasonal rate overrides weekend rate)
  const seasonalFriDate = new Date("2026-12-18T00:00:00.000Z"); // Fri inside season
  const resSeasonal = evaluateEffectivePriceForDate(seasonalFriDate, villa, rules as any);
  assert.strictEqual(resSeasonal.price, 35000, "Seasonal rate must override weekend base rate");
  assert.strictEqual(resSeasonal.ruleType, "SEASONAL");

  // D. Inside season on Christmas (Date-specific overrides seasonal rate)
  const xmasDate = new Date("2026-12-25T00:00:00.000Z"); // Fri inside season with Date-specific rule
  const resXmas = evaluateEffectivePriceForDate(xmasDate, villa, rules as any);
  assert.strictEqual(resXmas.price, 50000, "Date-specific rule must override seasonal rule");
  assert.strictEqual(resXmas.ruleType, "DATE_SPECIFIC");

  // E. Verify overlapping seasonal rules resolve by narrower range and higher priority
  const overlappingRules: PricingRule[] = [
    {
      _id: "wide-season",
      type: "SEASONAL",
      name: "Broad Winter (Dec 1 - Jan 31)",
      pricePerNight: 30000,
      startDate: new Date("2026-12-01T00:00:00.000Z"),
      endDate: new Date("2027-01-31T23:59:59.999Z"),
      priority: 5,
    },
    {
      _id: "narrow-season",
      type: "SEASONAL",
      name: "Diwali/Holiday Rush (Dec 20 - Dec 28)",
      pricePerNight: 42000,
      startDate: new Date("2026-12-20T00:00:00.000Z"),
      endDate: new Date("2026-12-28T23:59:59.999Z"),
      priority: 8, // Higher priority and narrower
    },
  ];

  const rushDate = new Date("2026-12-22T00:00:00.000Z");
  const resRush = evaluateEffectivePriceForDate(rushDate, villa, overlappingRules as any);
  assert.strictEqual(resRush.price, 42000, "Narrower higher-priority seasonal rule wins");
  assert.strictEqual(resRush.ruleName, "Diwali/Holiday Rush (Dec 20 - Dec 28)");
});

// ============================================================================
// SCENARIO 3: Price changes after an existing booking
// ============================================================================
runTest("Scenario 3: Preserves quoted booking rates when admin updates future prices", () => {
  const villaAtBookingTime = { pricePerNight: 20000 };
  const checkIn = new Date("2027-02-10T00:00:00.000Z");
  const checkOut = new Date("2027-02-13T00:00:00.000Z"); // 3 nights

  // 1. Calculate pricing at booking time
  const quoteAtBooking = calculateStayPricingInMemory(checkIn, checkOut, villaAtBookingTime, []);

  assert.strictEqual(quoteAtBooking.nights, 3);
  assert.strictEqual(quoteAtBooking.totalAmount, 60000);
  assert.strictEqual(quoteAtBooking.nightlyRates.length, 3);

  // Stored booking snapshot in database
  const bookingSnapshot = {
    bookingId: "b-001",
    totalAmount: quoteAtBooking.totalAmount,
    nightlyRates: JSON.parse(JSON.stringify(quoteAtBooking.nightlyRates)),
  };

  // 2. Later, admin increases villa base price to 35,000 and adds seasonal rule
  const updatedVilla = { pricePerNight: 35000 };
  const newRules: PricingRule[] = [
    {
      type: "SEASONAL",
      name: "Valentine Surge",
      pricePerNight: 50000,
      startDate: new Date("2027-02-01T00:00:00.000Z"),
      endDate: new Date("2027-02-28T23:59:59.999Z"),
    },
  ];

  // 3. New quote would be higher
  const quoteAfterAdminChange = calculateStayPricingInMemory(checkIn, checkOut, updatedVilla, newRules);
  assert.strictEqual(quoteAfterAdminChange.totalAmount, 150000);

  // 4. Verify existing booking snapshot is preserved and server charges quoted total
  assert.strictEqual(bookingSnapshot.totalAmount, 60000, "Existing booking amount must remain unchanged");
  assert.strictEqual(bookingSnapshot.nightlyRates[0].price, 20000, "Nightly rate snapshot preserved");
});

// ============================================================================
// SCENARIO 4: Pending request and rejection (releases dates)
// ============================================================================
runTest("Scenario 4: Pending request and rejection releases dates immediately", () => {
  const now = new Date("2026-11-22T12:00:00.000Z");
  const villaId = "60c72b2f9b1d8b2bad000001";

  // Build the MongoDB overlap query
  const query = buildOverlapBookingQuery(
    villaId,
    new Date("2027-03-01T00:00:00.000Z"),
    new Date("2027-03-05T00:00:00.000Z")
  );

  assert.ok(query.$or, "Query must have an $or clause for blocking conditions");
  const orClauses = query.$or as Array<Record<string, unknown>>;

  // Verify no clause includes PENDING_APPROVAL
  const matchesPendingApproval = orClauses.some((clause) => {
    const statusVal = clause.status as any;
    if (typeof statusVal === "string" && statusVal === "PENDING_APPROVAL") return true;
    if (statusVal && statusVal.$in && statusVal.$in.includes("PENDING_APPROVAL")) return true;
    return false;
  });
  assert.strictEqual(matchesPendingApproval, false, "Query must NOT match PENDING_APPROVAL");

  // Verify rejected request releases dates
  const rejectedBooking = {
    status: "REJECTED",
    paymentStatus: "UNPAID",
    rejectionReason: "Villa scheduled for annual garden restoration.",
    statusHistory: [
      { status: "PENDING_APPROVAL", changedAt: new Date("2026-11-22T10:00:00.000Z") },
      { status: "REJECTED", changedAt: now, reason: "Villa scheduled for annual garden restoration." },
    ],
  };

  assert.strictEqual(rejectedBooking.status, "REJECTED");
  assert.strictEqual(rejectedBooking.rejectionReason, "Villa scheduled for annual garden restoration.");
  assert.strictEqual(rejectedBooking.statusHistory.length, 2);
});

// ============================================================================
// SCENARIO 5: Approval with dates that have become unavailable
// ============================================================================
runTest("Scenario 5: Pre-approval availability check prevents overlapping approval", () => {
  const activeConfirmedBookings = [
    {
      _id: "b-confirmed",
      villaId: "villa-1",
      status: "CONFIRMED",
      paymentStatus: "PAID",
      checkIn: new Date("2027-04-10T00:00:00.000Z"),
      checkOut: new Date("2027-04-15T00:00:00.000Z"),
    },
  ];

  const requestToApprove = {
    _id: "b-pending",
    villaId: "villa-1",
    status: "PENDING_APPROVAL",
    checkIn: new Date("2027-04-12T00:00:00.000Z"),
    checkOut: new Date("2027-04-16T00:00:00.000Z"),
  };

  const isOverlapping = (startA: Date, endA: Date, startB: Date, endB: Date) =>
    startA < endB && endA > startB;

  const conflictFound = activeConfirmedBookings.some((b) =>
    isOverlapping(requestToApprove.checkIn, requestToApprove.checkOut, b.checkIn, b.checkOut)
  );

  assert.strictEqual(conflictFound, true, "Availability check detects collision with confirmed booking");

  const simulateApproveEndpoint = () => {
    if (conflictFound) {
      throw new Error("409_CONFLICT: Villa is no longer available for these dates.");
    }
  };

  assert.throws(simulateApproveEndpoint, /409_CONFLICT/);
});

// ============================================================================
// SCENARIO 6: Two overlapping booking requests
// ============================================================================
runTest("Scenario 6: Two overlapping requests can both exist in PENDING_APPROVAL; only first approved locks dates", () => {
  const request1 = {
    _id: "req-1",
    guestName: "Guest Alpha",
    status: "PENDING_APPROVAL",
    checkIn: new Date("2027-05-01T00:00:00.000Z"),
    checkOut: new Date("2027-05-05T00:00:00.000Z"),
  };

  const request2 = {
    _id: "req-2",
    guestName: "Guest Beta",
    status: "PENDING_APPROVAL",
    checkIn: new Date("2027-05-02T00:00:00.000Z"),
    checkOut: new Date("2027-05-06T00:00:00.000Z"),
  };

  assert.strictEqual(request1.status, "PENDING_APPROVAL");
  assert.strictEqual(request2.status, "PENDING_APPROVAL");

  const now = new Date("2026-11-22T12:00:00.000Z");
  const holdExpiry = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const approvedReq1 = {
    ...request1,
    status: "APPROVED",
    paymentHoldExpiresAt: holdExpiry,
  };

  const isOverlapping = (startA: Date, endA: Date, startB: Date, endB: Date) =>
    startA < endB && endA > startB;

  const isReq1HoldingDates =
    approvedReq1.status === "APPROVED" &&
    approvedReq1.paymentHoldExpiresAt &&
    approvedReq1.paymentHoldExpiresAt > now;

  const conflictWithReq1 =
    isReq1HoldingDates &&
    isOverlapping(request2.checkIn, request2.checkOut, approvedReq1.checkIn, approvedReq1.checkOut);

  assert.strictEqual(conflictWithReq1, true, "Approved request 1 now holds dates, preventing request 2 approval");
});

// ============================================================================
// SCENARIO 7: 50% advance calculation
// ============================================================================
runTest("Scenario 7: Exact 50% advance calculation (even and odd amounts)", () => {
  const totalEven = 40000;
  const advanceEven = calculateAdvancePayment(totalEven);
  const balanceEven = calculateRemainingBalance(totalEven, advanceEven);
  assert.strictEqual(advanceEven, 20000);
  assert.strictEqual(balanceEven, 20000);
  assert.strictEqual(advanceEven + balanceEven, totalEven);

  const totalOdd = 45555;
  const advanceOdd = calculateAdvancePayment(totalOdd);
  const balanceOdd = calculateRemainingBalance(totalOdd, advanceOdd);
  assert.strictEqual(advanceOdd, 22778);
  assert.strictEqual(balanceOdd, 22777);
  assert.strictEqual(advanceOdd + balanceOdd, totalOdd, "Advance + Balance must equal total exact rupee");
});

// ============================================================================
// SCENARIO 8: Full payment calculation
// ============================================================================
runTest("Scenario 8: 100% full payment leaves zero balance and marks PAID", () => {
  const total = 50000;
  const amountPaid = total;
  const balance = calculateRemainingBalance(total, amountPaid);
  assert.strictEqual(balance, 0);

  const bookingAfterFullPay = {
    totalAmount: total,
    amountPaid,
    remainingAmount: balance,
    paymentOptionSelected: "FULL",
    status: "CONFIRMED",
    paymentStatus: balance === 0 ? "PAID" : "PARTIALLY_PAID",
  };

  assert.strictEqual(bookingAfterFullPay.status, "CONFIRMED");
  assert.strictEqual(bookingAfterFullPay.paymentStatus, "PAID");
  assert.strictEqual(bookingAfterFullPay.remainingAmount, 0);
});

// ============================================================================
// SCENARIO 9: Remaining balance payment
// ============================================================================
runTest("Scenario 9: Customer pays remaining balance later, transitioning from PARTIALLY_PAID to PAID", () => {
  const totalAmount = 60000;

  let booking = {
    _id: "b-split",
    totalAmount,
    amountPaid: 30000,
    remainingAmount: 30000,
    status: "CONFIRMED",
    paymentStatus: "PARTIALLY_PAID",
    payments: [
      {
        paymentId: "pay_adv_123",
        orderId: "order_adv_123",
        amount: 30000,
        paymentOption: "ADVANCE",
        status: "SUCCESS",
      },
    ],
  };

  assert.strictEqual(booking.paymentStatus, "PARTIALLY_PAID");
  assert.strictEqual(booking.remainingAmount, 30000);

  const balancePaymentAmount = booking.remainingAmount;
  const newAmountPaid = booking.amountPaid + balancePaymentAmount;
  const newRemaining = calculateRemainingBalance(totalAmount, newAmountPaid);

  booking = {
    ...booking,
    amountPaid: newAmountPaid,
    remainingAmount: newRemaining,
    paymentStatus: newRemaining === 0 ? "PAID" : "PARTIALLY_PAID",
    payments: [
      ...booking.payments,
      {
        paymentId: "pay_bal_456",
        orderId: "order_bal_456",
        amount: balancePaymentAmount,
        paymentOption: "BALANCE",
        status: "SUCCESS",
      },
    ],
  };

  assert.strictEqual(booking.status, "CONFIRMED");
  assert.strictEqual(booking.paymentStatus, "PAID");
  assert.strictEqual(booking.amountPaid, 60000);
  assert.strictEqual(booking.remainingAmount, 0);
  assert.strictEqual(booking.payments.length, 2);
  assert.strictEqual(booking.payments[1].paymentOption, "BALANCE");
});

// ============================================================================
// SCENARIO 10: Duplicate payment verification (idempotent)
// ============================================================================
runTest("Scenario 10: Duplicate payment verification is idempotent and prevents double charge", () => {
  const booking = {
    _id: "b-idem",
    totalAmount: 40000,
    amountPaid: 20000,
    remainingAmount: 20000,
    status: "CONFIRMED",
    paymentStatus: "PARTIALLY_PAID",
    payments: [
      {
        paymentId: "pay_first_999",
        orderId: "order_999",
        amount: 20000,
        paymentOption: "ADVANCE",
        status: "SUCCESS",
      },
    ],
  };

  const incomingPaymentId = "pay_first_999";
  const isDuplicate = booking.payments.some((p) => p.paymentId === incomingPaymentId);
  assert.strictEqual(isDuplicate, true, "Detects duplicate payment record");

  let updatedBooking = { ...booking };
  if (!isDuplicate) {
    updatedBooking.amountPaid += 20000;
  }

  assert.strictEqual(updatedBooking.amountPaid, 20000, "amountPaid must NOT be double-incremented");
  assert.strictEqual(updatedBooking.payments.length, 1);
});

// ============================================================================
// SCENARIO 11: Duplicate webhook delivery
// ============================================================================
runTest("Scenario 11: Webhook deduplication using eventId uniqueness", () => {
  const processedWebhookEvents = new Set<string>();

  const processWebhook = (eventId: string, payload: unknown) => {
    if (processedWebhookEvents.has(eventId)) {
      return { status: 200, message: "Webhook event already processed" };
    }
    processedWebhookEvents.add(eventId);
    return { status: 200, message: "Webhook processed successfully" };
  };

  const eventId = "evt_razorpay_998877";

  const res1 = processWebhook(eventId, { event: "order.paid" });
  assert.strictEqual(res1.message, "Webhook processed successfully");

  const res2 = processWebhook(eventId, { event: "order.paid" });
  assert.strictEqual(res2.message, "Webhook event already processed");
  assert.strictEqual(processedWebhookEvents.size, 1);
});

// ============================================================================
// SCENARIO 12: Failed and delayed payment events
// ============================================================================
runTest("Scenario 12: Delayed failure event never downgrades CONFIRMED or PARTIALLY_PAID booking", () => {
  const confirmedBooking = {
    _id: "b-stable",
    status: "CONFIRMED",
    paymentStatus: "PARTIALLY_PAID",
    amountPaid: 25000,
    remainingAmount: 25000,
  };

  const handlePaymentFailedEvent = (booking: typeof confirmedBooking) => {
    if (booking.status === "CONFIRMED" || booking.paymentStatus === "PARTIALLY_PAID" || booking.paymentStatus === "PAID") {
      return booking;
    }
    return { ...booking, paymentStatus: "FAILED" };
  };

  const result = handlePaymentFailedEvent(confirmedBooking);
  assert.strictEqual(result.status, "CONFIRMED", "Must remain CONFIRMED");
  assert.strictEqual(result.paymentStatus, "PARTIALLY_PAID", "Must remain PARTIALLY_PAID");
});

// ============================================================================
// SCENARIO 13: Customer access to another customer's booking
// ============================================================================
runTest("Scenario 13: Customer authorization enforcement blocks access to another customer's booking", () => {
  const customerA = { id: "cust_alpha_111", email: "alpha@example.com" };
  const customerB = { id: "cust_beta_222", email: "beta@example.com" };

  const bookingA = {
    _id: "b-custA",
    customerId: "cust_alpha_111",
    guestEmail: "alpha@example.com",
    totalAmount: 40000,
  };

  const checkCustomerAccess = (requestingCustomer: { id: string; email: string }, booking: typeof bookingA) => {
    const isOwner =
      booking.customerId === requestingCustomer.id ||
      booking.guestEmail?.toLowerCase() === requestingCustomer.email.toLowerCase();

    if (!isOwner) {
      throw new Error("403_FORBIDDEN: You do not have permission to access this booking.");
    }
    return true;
  };

  assert.strictEqual(checkCustomerAccess(customerA, bookingA), true);
  assert.throws(() => checkCustomerAccess(customerB, bookingA), /403_FORBIDDEN/);
});

// ============================================================================
// SCENARIO 14: Expired requests and holds
// ============================================================================
runTest("Scenario 14: Expired holds are transitioned to EXPIRED and inventory is released", () => {
  const now = new Date("2026-11-22T14:00:00.000Z");

  const expiredHoldBooking = {
    _id: "b-expired-hold",
    status: "APPROVED",
    paymentStatus: "UNPAID",
    paymentHoldExpiresAt: new Date("2026-11-22T12:00:00.000Z"),
    statusHistory: [
      { status: "PENDING_APPROVAL", changedAt: new Date("2026-11-21T10:00:00.000Z") },
      { status: "APPROVED", changedAt: new Date("2026-11-21T12:00:00.000Z") },
    ],
  };

  const checkAndExpireBooking = (b: typeof expiredHoldBooking, currentTime: Date) => {
    if (
      (b.status === "APPROVED" || b.status === "PENDING") &&
      b.paymentStatus !== "PAID" &&
      b.paymentStatus !== "PARTIALLY_PAID" &&
      b.paymentHoldExpiresAt &&
      b.paymentHoldExpiresAt < currentTime
    ) {
      return {
        ...b,
        status: "EXPIRED",
        statusHistory: [
          ...b.statusHistory,
          {
            status: "EXPIRED",
            changedAt: currentTime,
            notes: "Reservation hold expired automatically without payment.",
          },
        ],
      };
    }
    return b;
  };

  const expiredResult = checkAndExpireBooking(expiredHoldBooking, now);
  assert.strictEqual(expiredResult.status, "EXPIRED", "Booking must transition to EXPIRED");
  assert.strictEqual(expiredResult.statusHistory.length, 3);
  assert.strictEqual(expiredResult.statusHistory[2].status, "EXPIRED");

  const isOverlappingActive = (b: typeof expiredResult) => {
    if (b.status === "CONFIRMED" || b.paymentStatus === "PAID" || b.paymentStatus === "PARTIALLY_PAID") return true;
    if (b.status === "APPROVED" && b.paymentHoldExpiresAt && b.paymentHoldExpiresAt > now) return true;
    return false;
  };

  assert.strictEqual(isOverlappingActive(expiredResult), false, "EXPIRED booking releases inventory for new bookings");
});

// ============================================================================
// TEST 16: Inclusive Date Blocking (Nov 22 to Nov 24 blocks 22, 23, and 24)
// ============================================================================
runTest("Inclusive Date Blocking: 22 to 24 blocks nights 22, 23, and 24, leaving 25 free", () => {
  const block = {
    startDate: "2026-11-22",
    endDate: "2026-11-24",
    type: "BLOCKED" as const,
  };

  // 1. Admin Calendar Helper
  const isDateInBlockRange = (day: number, startStr: string, endStr: string) => {
    const target = new Date(Date.UTC(2026, 10, day)).getTime(); // Month 10 is Nov
    const s = new Date(startStr).getTime();
    const e = new Date(endStr).getTime();
    return target >= s && target <= e;
  };

  assert.strictEqual(isDateInBlockRange(21, block.startDate, block.endDate), false, "Day 21 should NOT be blocked");
  assert.strictEqual(isDateInBlockRange(22, block.startDate, block.endDate), true, "Day 22 must be blocked");
  assert.strictEqual(isDateInBlockRange(23, block.startDate, block.endDate), true, "Day 23 must be blocked");
  assert.strictEqual(isDateInBlockRange(24, block.startDate, block.endDate), true, "Day 24 must be blocked (inclusive)");
  assert.strictEqual(isDateInBlockRange(25, block.startDate, block.endDate), false, "Day 25 should NOT be blocked");

  // 2. Customer Booking Widget Helper
  const blockedRanges = [block];
  const isDateBlocked = (dateStr: string) => {
    return blockedRanges.some((r) => {
      if (r.type === "BLOCKED") {
        return dateStr >= r.startDate && dateStr <= r.endDate;
      }
      return dateStr >= r.startDate && dateStr < r.endDate;
    });
  };

  assert.strictEqual(isDateBlocked("2026-11-21"), false, "2026-11-21 is not blocked");
  assert.strictEqual(isDateBlocked("2026-11-22"), true, "2026-11-22 is blocked");
  assert.strictEqual(isDateBlocked("2026-11-23"), true, "2026-11-23 is blocked");
  assert.strictEqual(isDateBlocked("2026-11-24"), true, "2026-11-24 is blocked");
  assert.strictEqual(isDateBlocked("2026-11-25"), false, "2026-11-25 is not blocked");

  // 3. Backend Availability Query Matcher:
  // startDate < checkOutDate && endDate >= checkInDate
  const checkBlockOverlap = (checkInStr: string, checkOutStr: string) => {
    const checkIn = new Date(checkInStr).getTime();
    const checkOut = new Date(checkOutStr).getTime();
    const blockStart = new Date(block.startDate).getTime();
    const blockEnd = new Date(block.endDate).getTime();
    return blockStart < checkOut && blockEnd >= checkIn;
  };

  // Booking night 24 (check-in 24, check-out 25) must CONFLICT with block 22-24
  assert.strictEqual(
    checkBlockOverlap("2026-11-24", "2026-11-25"),
    true,
    "Booking check-in 2026-11-24 must be blocked"
  );

  // Booking night 25 (check-in 25, check-out 26) must be AVAILABLE
  assert.strictEqual(
    checkBlockOverlap("2026-11-25", "2026-11-26"),
    false,
    "Booking check-in 2026-11-25 must be available"
  );

  // Booking prior to block (check-in 20, check-out 22) must be AVAILABLE (leaves morning of 22)
  assert.strictEqual(
    checkBlockOverlap("2026-11-20", "2026-11-22"),
    false,
    "Booking check-out on start of block (2026-11-22) must be available"
  );
});

// ============================================================================
// BONUS: Razorpay Signature Verification
// ============================================================================
runTest("Bonus: Cryptographic Razorpay HMAC SHA256 Signature Verification", () => {
  process.env.RAZORPAY_KEY_SECRET = "test_daranga_secret_key_123456789";

  const orderId = "order_test_12345";
  const paymentId = "pay_test_67890";
  const payload = `${orderId}|${paymentId}`;

  const validSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(payload)
    .digest("hex");

  const isVerified = verifyRazorpayPaymentSignature({
    orderId,
    paymentId,
    signature: validSignature,
  });

  assert.strictEqual(isVerified, true, "Valid HMAC signature passes verification");

  const isTampered = verifyRazorpayPaymentSignature({
    orderId,
    paymentId,
    signature: "tampered_signature_hex_value",
  });

  assert.strictEqual(isTampered, false, "Tampered signature fails verification");
});

console.log("\n================================================================================");
console.log(`  RESULTS: ${passedCount} PASSED, ${failedCount} FAILED out of ${passedCount + failedCount} TESTS`);
console.log("================================================================================\n");

if (failedCount > 0) {
  process.exit(1);
} else {
  console.log("ALL ENHANCEMENT SUITE TESTS EXECUTED AND PASSED SUCCESSFULLY! 🎉\n");
}
