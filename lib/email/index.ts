import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import "@/models/Villa";

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
}

export interface SendEmailResult {
  success: boolean;
  mocked?: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Get configured public site URL for customer email CTA buttons.
 */
export function getSiteBaseUrl(): string {
  const url =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

/**
 * Core transactional email sender using HTTP API (Resend / SendGrid compatible).
 * In test mode or when RESEND_API_KEY is unset, logs dispatch safely without failing.
 */
export async function sendEmail(
  options: SendEmailOptions
): Promise<SendEmailResult> {
  const { to: rawTo, subject, html } = options;

  const recipients = (Array.isArray(rawTo) ? rawTo : rawTo.split(","))
    .map((e) => e.trim())
    .filter((e) => e.includes("@"));

  if (recipients.length === 0) {
    return { success: false, error: "Invalid recipient email address." };
  }

  const apiKey = (process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY || "").trim();
  const rawFrom = process.env.EMAIL_FROM || "Daranga Villas <reservations@darangavillas.com>";
  const fromAddress = rawFrom.replace(/^["']|["']$/g, "").trim();

  // Stub/Mock mode for automated test suites or missing server API keys
  if (!apiKey || process.env.NODE_ENV === "test" || process.env.MOCK_EMAIL === "true") {
    console.log(
      `[EMAIL STUB] RESEND_API_KEY not configured or test mode active. Logged "${subject}" to <${recipients.join(", ")}> from <${fromAddress}>`
    );
    return { success: true, mocked: true, messageId: `stub_${Date.now()}` };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: recipients,
        subject,
        html,
      }),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const errorMsg =
        data?.message ||
        data?.error ||
        (data ? JSON.stringify(data) : `HTTP ${response.status}`);
      console.error(`[Resend Error] Failed to send to <${recipients.join(", ")}> from <${fromAddress}>:`, errorMsg);
      return { success: false, error: errorMsg };
    }

    return {
      success: true,
      messageId: data?.id || `resend_${Date.now()}`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Network error sending email";
    console.error(`[Resend Network Error] Failed for <${recipients.join(", ")}>:`, msg);
    return { success: false, error: msg };
  }
}

export interface BookingEmailData {
  _id?: unknown;
  id?: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkIn: Date | string;
  checkOut: Date | string;
  guests: number;
  totalAmount: number;
  amountPaid?: number;
  remainingAmount?: number;
  paymentOptionSelected?: string;
  status: string;
  paymentStatus: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  villaId?: {
    name?: string;
    title?: string;
    location?: string;
    city?: string;
    pricePerNight?: number;
  } | unknown;
  villa?: {
    name?: string;
    title?: string;
    location?: string;
    city?: string;
    pricePerNight?: number;
  } | null;
}

/**
 * Generate Customer Booking Confirmation HTML Email
 */
export function generateCustomerConfirmationEmailHtml(
  booking: BookingEmailData,
  baseUrl: string
): string {
  const villaObj =
    booking.villaId && typeof booking.villaId === "object"
      ? (booking.villaId as { name?: string; title?: string; location?: string; city?: string; pricePerNight?: number })
      : booking.villa || undefined;
  const bookingRef = `#${(booking._id || booking.id || "").toString().slice(-8).toUpperCase()}`;
  const villaName =
    villaObj?.title || villaObj?.name || "Daranga Villa Sanctuary";
  const villaLocation =
    villaObj?.location || villaObj?.city || "Udaipur, Rajasthan";

  const checkInStr = new Date(booking.checkIn).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const checkOutStr = new Date(booking.checkOut).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const diffTime = Math.max(0, new Date(booking.checkOut).getTime() - new Date(booking.checkIn).getTime());
  const nights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));

  const customerBookingUrl = `${baseUrl}/account/bookings/${booking._id || booking.id}`;

  const isPartial = booking.paymentStatus === "PARTIALLY_PAID";
  const amountPaid = typeof booking.amountPaid === "number" ? booking.amountPaid : (isPartial ? Math.round(booking.totalAmount * 0.5) : booking.totalAmount);
  const remainingAmount = typeof booking.remainingAmount === "number" ? booking.remainingAmount : (isPartial ? booking.totalAmount - amountPaid : 0);

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Booking Confirmed — Daranga Villa</title>
</head>
<body style="margin:0; padding:0; background-color:#FCFBF9; font-family:'Helvetica Neue', Helvetica, Arial, sans-serif; color:#202020;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#FCFBF9; padding: 40px 10px;">
    <tr>
      <td align="center">
        <table width="600" border="0" cellspacing="0" cellpadding="0" style="background-color:#FFFFFF; border-radius:16px; overflow:hidden; border:1px solid #E8E8E8; box-shadow: 0 10px 30px rgba(0,0,0,0.06);">
          
          <!-- Header Branding -->
          <tr>
            <td style="padding: 36px 40px; text-align:center; border-bottom:1px solid #E8E8E8; background-color:#202020;">
              <span style="font-size:10px; font-weight:700; letter-spacing:0.25em; color:#EFA1AA; text-transform:uppercase; display:block; margin-bottom:6px;">
                DARANGA VILLA • PRIVATE SANCTUARY
              </span>
              <h1 style="font-family:Georgia, serif; font-size:26px; font-weight:300; color:#FFFFFF; margin:0; letter-spacing:0.02em;">
                Your Stay Reservation is Confirmed
              </h1>
            </td>
          </tr>

          <!-- Status & Reference -->
          <tr>
            <td style="padding: 30px 40px 10px 40px; text-align:center;">
              <span style="display:inline-block; padding: 6px 16px; background-color: rgba(63,118,88,0.1); border:1px solid rgba(63,118,88,0.3); border-radius:20px; font-size:11px; font-weight:700; letter-spacing:0.2em; color:#3F7658; text-transform:uppercase;">
                ✓ ${isPartial ? "50% ADVANCE PAID • RESERVATION CONFIRMED" : "FULL PAYMENT VERIFIED • RESERVATION CONFIRMED"}
              </span>
              <p style="font-size:13px; color:#555555; margin-top:16px; margin-bottom:0; font-weight:300;">
                Booking Reference: <strong style="font-family:monospace; color:#202020; font-size:15px;">${bookingRef}</strong>
              </p>
            </td>
          </tr>

          <!-- Main Details Box -->
          <tr>
            <td style="padding: 20px 40px 30px 40px;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#F7F7F6; border-radius:12px; border:1px solid #E8E8E8; padding: 24px;">
                
                <!-- Villa Title -->
                <tr>
                  <td colspan="2" style="padding-bottom:16px; border-bottom:1px solid #E8E8E8;">
                    <span style="font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.18em; color:#EFA1AA; display:block; margin-bottom:4px;">
                      Villa Residence
                    </span>
                    <h2 style="font-family:Georgia, serif; font-size:20px; font-weight:400; color:#202020; margin:0;">
                      ${villaName}
                    </h2>
                    <span style="font-size:12px; color:#66635F; display:block; margin-top:2px;">
                      ${villaLocation}
                    </span>
                  </td>
                </tr>

                <!-- Schedule -->
                <tr>
                  <td style="padding: 16px 0; border-bottom:1px solid #E8E6E2; width:50%;">
                    <span style="font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.18em; color:#66635F; display:block; margin-bottom:4px;">Check-In</span>
                    <span style="font-size:14px; font-weight:600; color:#202020;">${checkInStr}</span>
                    <span style="font-size:11px; color:#8A8782; display:block; margin-top:2px;">From 2:00 PM</span>
                  </td>
                  <td style="padding: 16px 0; border-bottom:1px solid #E8E6E2; width:50%;">
                    <span style="font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.18em; color:#66635F; display:block; margin-bottom:4px;">Check-Out</span>
                    <span style="font-size:14px; font-weight:600; color:#202020;">${checkOutStr}</span>
                    <span style="font-size:11px; color:#8A8782; display:block; margin-top:2px;">Until 11:00 AM</span>
                  </td>
                </tr>

                <!-- Guest & Duration -->
                <tr>
                  <td style="padding: 16px 0; border-bottom:1px solid #E8E6E2;">
                    <span style="font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.18em; color:#66635F; display:block; margin-bottom:4px;">Duration</span>
                    <span style="font-size:13px; color:#202020; font-weight:500;">${nights} Night${nights > 1 ? "s" : ""}</span>
                  </td>
                  <td style="padding: 16px 0; border-bottom:1px solid #E8E6E2;">
                    <span style="font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.18em; color:#66635F; display:block; margin-bottom:4px;">Guests</span>
                    <span style="font-size:13px; color:#202020; font-weight:500;">${booking.guests} Guest${booking.guests > 1 ? "s" : ""}</span>
                  </td>
                </tr>

                <!-- Payment Breakdown -->
                <tr>
                  <td colspan="2" style="padding: 16px 0; border-bottom:1px solid #E8E6E2;">
                    <table width="100%" border="0" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="padding: 4px 0; font-size:12px; color:#66635F;">Total Booking Amount:</td>
                        <td align="right" style="padding: 4px 0; font-size:13px; font-weight:600; color:#202020;">
                          ₹${booking.totalAmount?.toLocaleString("en-IN")}
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 0; font-size:12px; color:#3F7658; font-weight:600;">Amount Paid Now:</td>
                        <td align="right" style="padding: 4px 0; font-size:13px; font-weight:700; color:#3F7658;">
                          ₹${amountPaid?.toLocaleString("en-IN")}
                        </td>
                      </tr>
                      ${
                        remainingAmount > 0
                          ? `<tr>
                              <td style="padding: 4px 0; font-size:12px; color:#D9822B; font-weight:600;">Remaining Balance Due:</td>
                              <td align="right" style="padding: 4px 0; font-size:13px; font-weight:700; color:#D9822B;">
                                ₹${remainingAmount?.toLocaleString("en-IN")}
                              </td>
                            </tr>`
                          : ""
                      }
                    </table>
                  </td>
                </tr>

                <!-- Guest Info -->
                <tr>
                  <td colspan="2" style="padding: 16px 0;">
                    <span style="font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.18em; color:#66635F; display:block; margin-bottom:6px;">Primary Guest Credentials</span>
                    <span style="font-size:13px; color:#202020; display:block; font-weight:500;">${booking.guestName}</span>
                    <span style="font-size:12px; color:#66635F; display:block; margin-top:2px;">${booking.guestEmail} • ${booking.guestPhone}</span>
                  </td>
                </tr>

              </table>
            </td>
          </tr>

          <!-- CTA Button -->
          <tr>
            <td style="padding: 0 40px 30px 40px; text-align:center;">
              <a href="${customerBookingUrl}" target="_blank" style="display:inline-block; padding: 14px 32px; background-color:#202020; color:#FFFFFF; text-decoration:none; font-size:12px; font-weight:700; letter-spacing:0.2em; text-transform:uppercase; border-radius:8px;">
                VIEW RESERVATION DETAILS &rarr;
              </a>
            </td>
          </tr>

          <!-- Terms & Concierge Footer -->
          <tr>
            <td style="padding: 24px 40px 36px 40px; background-color:#F7F6F3; border-top:1px solid #E8E6E2; font-size:11px; color:#8A8782; line-height:1.6;">
              <strong style="color:#202020; font-weight:600; display:block; margin-bottom:4px;">Cancellation &amp; Concierge Policy:</strong>
              Cancellations requested up to 14 days prior to check-in qualify for a full refund subject to concierge terms. For questions regarding your stay, contact our team at <a href="mailto:darangavillas66@gmail.com" style="color:#202020; font-weight:600; text-decoration:none;">darangavillas66@gmail.com</a>.
              <br><br>
              © Daranga Villa Sanctuary. All rights reserved.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Generate Admin Notification HTML Email
 */
export function generateAdminNotificationEmailHtml(
  booking: BookingEmailData,
  baseUrl: string
): string {
  const villaObj =
    booking.villaId && typeof booking.villaId === "object"
      ? (booking.villaId as { name?: string; title?: string; location?: string; city?: string })
      : booking.villa || undefined;

  const bookingRef = `#${(booking._id || booking.id || "").toString().slice(-8).toUpperCase()}`;
  const villaName =
    villaObj?.title || villaObj?.name || "Daranga Villa Sanctuary";

  const checkInStr = new Date(booking.checkIn).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const checkOutStr = new Date(booking.checkOut).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const amountPaid = booking.amountPaid || booking.totalAmount;
  const remaining = booking.remainingAmount || 0;

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:sans-serif; background:#F7F6F3; color:#202020; padding:20px;">
  <div style="max-width:550px; margin:0 auto; background:#FFFFFF; border:1px solid #E8E6E2; padding:24px; border-radius:12px; box-shadow:0 4px 12px rgba(0,0,0,0.04);">
    <h2 style="color:#202020; margin-top:0; font-family:Georgia, serif;">[Admin Alert] Verified Booking Payment Received</h2>
    <p style="font-size:13px; color:#66635F;">A verified payment has been recorded for <strong>${villaName}</strong>.</p>
    
    <table width="100%" style="font-size:12px; border-collapse:collapse; margin-top:16px;">
      <tr><td style="padding:6px 0; color:#66635F;">Booking Ref:</td><td style="font-weight:bold; color:#202020;">${bookingRef}</td></tr>
      <tr><td style="padding:6px 0; color:#66635F;">Villa:</td><td style="color:#202020;">${villaName}</td></tr>
      <tr><td style="padding:6px 0; color:#66635F;">Dates:</td><td style="color:#202020;">${checkInStr} → ${checkOutStr}</td></tr>
      <tr><td style="padding:6px 0; color:#66635F;">Guests:</td><td style="color:#202020;">${booking.guests} Guests</td></tr>
      <tr><td style="padding:6px 0; color:#66635F;">Guest Name:</td><td style="color:#202020;">${booking.guestName}</td></tr>
      <tr><td style="padding:6px 0; color:#66635F;">Guest Email:</td><td style="color:#202020;">${booking.guestEmail}</td></tr>
      <tr><td style="padding:6px 0; color:#66635F;">Total Booking:</td><td style="font-size:14px; font-weight:bold; color:#202020;">₹${booking.totalAmount?.toLocaleString("en-IN")}</td></tr>
      <tr><td style="padding:6px 0; color:#3F6B52;">Amount Paid:</td><td style="font-size:14px; font-weight:bold; color:#3F6B52;">₹${amountPaid?.toLocaleString("en-IN")}</td></tr>
      ${remaining > 0 ? `<tr><td style="padding:6px 0; color:#D9822B;">Balance Outstanding:</td><td style="font-size:14px; font-weight:bold; color:#D9822B;">₹${remaining?.toLocaleString("en-IN")}</td></tr>` : ""}
      <tr><td style="padding:6px 0; color:#66635F;">Status:</td><td style="font-weight:bold; color:#3F6B52;">CONFIRMED (${booking.paymentStatus})</td></tr>
    </table>

    <div style="margin-top:20px; text-align:center;">
      <a href="${baseUrl}/admin/bookings" style="display:inline-block; padding:10px 20px; background:#202020; color:#FFFFFF; text-decoration:none; font-weight:bold; border-radius:6px; font-size:11px; text-transform:uppercase;">View Admin Dashboard</a>
    </div>
  </div>
</body>
</html>
  `;
}

/**
 * Trigger Customer Approval Notification Email.
 */
export async function triggerBookingApprovalEmail(bookingId: string): Promise<SendEmailResult> {
  try {
    await connectToDatabase();
    const booking = await Booking.findById(bookingId).populate("villaId");
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    const baseUrl = getSiteBaseUrl();
    const bookingRef = `#${booking._id.toString().slice(-8).toUpperCase()}`;
    const checkoutUrl = `${baseUrl}/account/bookings/${booking._id}`;

    const advanceAmount = Math.round(booking.totalAmount * 0.5);

    const html = `
<!DOCTYPE html>
<html>
<body style="font-family:'Helvetica Neue', Helvetica, Arial, sans-serif; background-color:#FCFBF9; color:#202020; margin:0; padding:30px 10px;">
  <div style="max-width:560px; margin:0 auto; background:#FFFFFF; border:1px solid #E8E8E8; border-radius:16px; padding:32px; box-shadow:0 8px 24px rgba(0,0,0,0.05);">
    <div style="text-align:center; padding-bottom:20px; border-bottom:1px solid #E8E8E8;">
      <span style="font-size:10px; font-weight:bold; letter-spacing:0.2em; color:#EFA1AA; text-transform:uppercase;">Daranga Villa Sanctuary</span>
      <h1 style="font-family:Georgia, serif; font-size:24px; font-weight:normal; margin:8px 0 0 0;">Booking Request Approved!</h1>
    </div>

    <p style="font-size:14px; line-height:1.6; margin-top:20px;">Dear ${booking.guestName},</p>
    <p style="font-size:13px; line-height:1.6; color:#555555;">
      Great news! Your booking request (Ref: <strong>${bookingRef}</strong>) has been approved by our concierge team.
      Your dates are temporarily held for you for <strong>24 hours</strong>.
    </p>

    <div style="background:#F7F7F6; border:1px solid #E8E8E8; border-radius:12px; padding:16px 20px; margin:20px 0;">
      <table width="100%" style="font-size:13px;">
        <tr><td style="color:#666; padding:4px 0;">Total Booking Amount:</td><td align="right" style="font-weight:bold;">₹${booking.totalAmount.toLocaleString("en-IN")}</td></tr>
        <tr><td style="color:#3F7658; padding:4px 0;">Option A: 50% Advance:</td><td align="right" style="font-weight:bold; color:#3F7658;">₹${advanceAmount.toLocaleString("en-IN")}</td></tr>
        <tr><td style="color:#202020; padding:4px 0;">Option B: 100% Full Payment:</td><td align="right" style="font-weight:bold;">₹${booking.totalAmount.toLocaleString("en-IN")}</td></tr>
      </table>
    </div>

    <div style="text-align:center; margin:28px 0;">
      <a href="${checkoutUrl}" style="display:inline-block; padding:14px 28px; background:#202020; color:#FFFFFF; text-decoration:none; font-size:11px; font-weight:bold; letter-spacing:0.18em; text-transform:uppercase; border-radius:8px;">
        COMPLETE PAYMENT &rarr;
      </a>
    </div>

    <p style="font-size:11px; color:#888; text-align:center; margin-top:24px; line-height:1.5;">
      Please complete your payment before the hold window expires to secure your dates.<br>
      © Daranga Villa Sanctuary.
    </p>
  </div>
</body>
</html>
    `;

    return await sendEmail({
      to: booking.guestEmail,
      subject: `Booking Request Approved — Complete Payment | Ref ${bookingRef}`,
      html,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error sending approval email";
    return { success: false, error: msg };
  }
}

/**
 * Trigger Customer Rejection Notification Email.
 */
export async function triggerBookingRejectionEmail(
  bookingId: string,
  rejectionReason: string
): Promise<SendEmailResult> {
  try {
    await connectToDatabase();
    const booking = await Booking.findById(bookingId).populate("villaId");
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    const bookingRef = `#${booking._id.toString().slice(-8).toUpperCase()}`;
    const baseUrl = getSiteBaseUrl();

    const html = `
<!DOCTYPE html>
<html>
<body style="font-family:'Helvetica Neue', Helvetica, Arial, sans-serif; background-color:#FCFBF9; color:#202020; margin:0; padding:30px 10px;">
  <div style="max-width:560px; margin:0 auto; background:#FFFFFF; border:1px solid #E8E8E8; border-radius:16px; padding:32px; box-shadow:0 8px 24px rgba(0,0,0,0.05);">
    <div style="text-align:center; padding-bottom:20px; border-bottom:1px solid #E8E8E8;">
      <span style="font-size:10px; font-weight:bold; letter-spacing:0.2em; color:#C94A4A; text-transform:uppercase;">Daranga Villa Sanctuary</span>
      <h1 style="font-family:Georgia, serif; font-size:24px; font-weight:normal; margin:8px 0 0 0;">Booking Request Update</h1>
    </div>

    <p style="font-size:14px; line-height:1.6; margin-top:20px;">Dear ${booking.guestName},</p>
    <p style="font-size:13px; line-height:1.6; color:#555555;">
      Thank you for your interest in Daranga Villa. Unfortunately, we are unable to accept your booking request for reference <strong>${bookingRef}</strong>.
    </p>

    <div style="background:#FFF5F5; border:1px solid #FAD2D2; border-radius:12px; padding:16px 20px; margin:20px 0;">
      <span style="font-size:11px; font-weight:bold; text-transform:uppercase; color:#C94A4A; display:block; margin-bottom:4px;">Reason:</span>
      <p style="font-size:13px; color:#202020; margin:0;">${rejectionReason}</p>
    </div>

    <p style="font-size:13px; line-height:1.6; color:#555555;">
      You are welcome to browse our calendar for alternative dates or reach out directly to our concierge desk.
    </p>

    <div style="text-align:center; margin:28px 0;">
      <a href="${baseUrl}/villas" style="display:inline-block; padding:12px 24px; background:#202020; color:#FFFFFF; text-decoration:none; font-size:11px; font-weight:bold; letter-spacing:0.18em; text-transform:uppercase; border-radius:8px;">
        EXPLORE OTHER DATES &rarr;
      </a>
    </div>

    <p style="font-size:11px; color:#888; text-align:center; margin-top:24px;">
      © Daranga Villa Sanctuary. All rights reserved.
    </p>
  </div>
</body>
</html>
    `;

    return await sendEmail({
      to: booking.guestEmail,
      subject: `Update on Your Booking Request — Daranga Villa | Ref ${bookingRef}`,
      html,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error sending rejection email";
    return { success: false, error: msg };
  }
}

/**
 * Idempotent Email Trigger Function for Confirmed Bookings.
 */
export async function triggerBookingConfirmationEmails(bookingId: string): Promise<{
  sent: boolean;
  reason?: string;
  error?: string;
}> {
  try {
    await connectToDatabase();

    const booking = await Booking.findById(bookingId).populate("villaId");

    if (!booking) {
      return {
        sent: false,
        reason: "BOOKING_NOT_FOUND",
      };
    }

    if (
      booking.status !== "CONFIRMED" ||
      (booking.paymentStatus !== "PAID" && booking.paymentStatus !== "PARTIALLY_PAID")
    ) {
      return {
        sent: false,
        reason: "BOOKING_NOT_CONFIRMED_OR_PAID",
      };
    }

    if (booking.confirmationEmailStatus === "SENT") {
      return {
        sent: false,
        reason: "ALREADY_SENT",
      };
    }

    const baseUrl = getSiteBaseUrl();
    const customerSubject = `Booking Confirmed — Daranga Villa | #${(booking._id || booking.id || "").toString().slice(-8).toUpperCase()}`;
    const customerHtml = generateCustomerConfirmationEmailHtml(booking, baseUrl);

    const customerResult = await sendEmail({
      to: booking.guestEmail,
      subject: customerSubject,
      html: customerHtml,
    });

    const bookingNotificationEmail =
      process.env.BOOKING_NOTIFICATION_EMAIL?.trim() || "Darangavillas@gmail.com";
    
    let adminResult: SendEmailResult = { success: true };
    if (bookingNotificationEmail) {
      const villaObj =
        booking.villaId && typeof booking.villaId === "object"
          ? (booking.villaId as { title?: string; name?: string })
          : null;
      const villaName = villaObj?.title || villaObj?.name || "Villa Sanctuary";
      const adminSubject = `[New Booking Confirmed] ${villaName} — ${booking.guestName} | #${(booking._id || booking.id || "").toString().slice(-8).toUpperCase()}`;
      const adminHtml = generateAdminNotificationEmailHtml(booking, baseUrl);

      adminResult = await sendEmail({
        to: bookingNotificationEmail,
        subject: adminSubject,
        html: adminHtml,
      });
    }

    if (customerResult.success && adminResult.success) {
      await Booking.updateOne(
        { _id: bookingId },
        {
          $set: {
            confirmationEmailStatus: "SENT",
            confirmationEmailSentAt: new Date(),
            confirmationEmailError: "",
          },
        }
      );
      console.log(`[Email Dispatch Success] Both customer and admin emails sent for booking ${bookingId}`);
      return { sent: true };
    } else {
      const errorDetails: string[] = [];
      if (!customerResult.success) {
        errorDetails.push(`Customer (${booking.guestEmail}): ${customerResult.error || "Delivery failed"}`);
      }
      if (!adminResult.success) {
        errorDetails.push(`Admin (${bookingNotificationEmail}): ${adminResult.error || "Delivery failed"}`);
      }
      const combinedError = errorDetails.join(" | ");

      await Booking.updateOne(
        { _id: bookingId },
        {
          $set: {
            confirmationEmailStatus: "FAILED",
            confirmationEmailError: combinedError,
          },
        }
      );
      console.error(`[Email Dispatch Failed] Booking ${bookingId}:`, combinedError);

      return {
        sent: false,
        error: combinedError,
      };
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Error sending emails";
    console.error(`Failed to trigger confirmation emails for ${bookingId}:`, errorMsg);

    try {
      await Booking.updateOne(
        { _id: bookingId },
        {
          $set: {
            confirmationEmailStatus: "FAILED",
            confirmationEmailError: errorMsg,
          },
        }
      );
    } catch {
      // Ignore
    }

    return { sent: false, error: errorMsg };
  }
}
