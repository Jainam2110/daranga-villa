"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { DarangaLogo } from "@/components/brand/daranga-logo";
import { Footer } from "@/components/layout/footer";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import {
  Calendar,
  Users,
  CreditCard,
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  MapPin,
  Bed,
  Bath,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  History,
} from "lucide-react";

import { getVillaAddress } from "@/lib/utils/villa-location";

export interface BookingDetail {
  id: string;
  _id?: string;
  villa: {
    _id?: string;
    id?: string;
    title?: string;
    name?: string;
    slug?: string;
    images?: string[];
    heroImage?: string;
    address?: string;
    city?: string;
    location?: unknown;
    pricePerNight?: number;
    bedrooms?: number;
    bathrooms?: number;
    maxGuests?: number;
    amenities?: string[];
  } | null;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  totalAmount: number;
  amountPaid?: number;
  remainingAmount?: number;
  paymentOptionSelected?: string;
  rejectionReason?: string;
  adminApproval?: {
    approvedBy?: string;
    approvedAt?: string;
    rejectedBy?: string;
    rejectedAt?: string;
  };
  nightlyRates?: Array<{
    date: string;
    price: number;
    ruleType?: string;
    ruleName?: string;
  }>;
  statusHistory?: Array<{
    status: string;
    changedAt: string;
    changedBy?: string;
    reason?: string;
    notes?: string;
  }>;
  payments?: Array<{
    paymentId: string;
    orderId: string;
    amount: number;
    currency: string;
    status: string;
    paymentOption: string;
    createdAt: string;
  }>;
  source?: string;
  status:
    | "PENDING_APPROVAL"
    | "APPROVED"
    | "CONFIRMED"
    | "CANCELLED"
    | "REJECTED"
    | "EXPIRED"
    | "COMPLETED"
    | string;
  paymentStatus:
    | "UNPAID"
    | "PARTIALLY_PAID"
    | "PENDING"
    | "PAID"
    | "FAILED"
    | "REFUNDED"
    | string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentHoldExpiresAt?: string;
  notes?: string;
  createdAt: string;
}

const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && (window as unknown as { Razorpay?: unknown }).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export function BookingDetailsClient({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const { firebaseUser, idToken, loading: authLoading } = useCustomerAuth();

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Live countdown state for hold expiry
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Payment states
  const [selectedPaymentOption, setSelectedPaymentOption] = useState<"ADVANCE" | "FULL">("ADVANCE");
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentActionError, setPaymentActionError] = useState<string | null>(null);
  const [paymentSuccessNote, setPaymentSuccessNote] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !firebaseUser) {
      router.push(`/login?redirect=/account/bookings/${bookingId}`);
    }
  }, [authLoading, firebaseUser, router, bookingId]);

  useEffect(() => {
    async function fetchBookingDetails() {
      if (!bookingId) return;
      if (authLoading) return;

      if (!firebaseUser) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        let activeToken = idToken;
        if (!activeToken && firebaseUser) {
          activeToken = await firebaseUser.getIdToken();
        }

        if (!activeToken) {
          setError("Authentication token required to view booking details.");
          setLoading(false);
          return;
        }

        const res = await fetch(`/api/customer/bookings/${bookingId}`, {
          headers: {
            Authorization: `Bearer ${activeToken}`,
          },
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          setError(data.error || "Unable to load booking details.");
          setBooking(null);
        } else {
          setBooking(data.booking);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Network error loading booking.";
        setError(msg);
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading) {
      fetchBookingDetails();
    }
  }, [authLoading, firebaseUser, idToken, bookingId]);

  // Update timer every second if active hold exists
  useEffect(() => {
    if (
      !booking ||
      (booking.status !== "APPROVED" && booking.status !== "PENDING") ||
      !booking.paymentHoldExpiresAt
    ) {
      return;
    }
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [booking]);

  const handleInitiatePayment = async (option: "ADVANCE" | "FULL" | "BALANCE") => {
    if (!booking) return;
    setPaymentActionError(null);
    setPaymentSuccessNote(null);
    setIsProcessingPayment(true);

    try {
      let activeToken = idToken;
      if (!activeToken && firebaseUser) {
        activeToken = await firebaseUser.getIdToken();
      }

      if (!activeToken) {
        setPaymentActionError("Please sign in to proceed with payment.");
        setIsProcessingPayment(false);
        return;
      }

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setPaymentActionError("Unable to load Razorpay payment SDK. Please check your network.");
        setIsProcessingPayment(false);
        return;
      }

      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          bookingId: booking.id || booking._id,
          paymentOption: option,
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success || !orderData.order) {
        setPaymentActionError(orderData.error || "Unable to initiate payment.");
        setIsProcessingPayment(false);
        return;
      }

      const { order, keyId } = orderData;
      const targetResidence = booking.villa?.title || booking.villa?.name || "Villa Residence";

      const options = {
        key: keyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "Daranga Villa",
        description:
          option === "ADVANCE"
            ? `50% Advance stay reservation for ${targetResidence}`
            : option === "BALANCE"
            ? `Remaining balance settlement for ${targetResidence}`
            : `Full stay reservation for ${targetResidence}`,
        order_id: order.id,
        prefill: {
          name: booking.guestName || "",
          email: booking.guestEmail || "",
          contact: booking.guestPhone || "",
        },
        theme: {
          color: "#202020",
        },
        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) {
          setIsProcessingPayment(true);
          try {
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${activeToken}`,
              },
              body: JSON.stringify({
                bookingId: booking.id || booking._id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              setPaymentActionError(verifyData.error || "Payment verification failed.");
            } else {
              setBooking(verifyData.booking);
              setPaymentSuccessNote(
                option === "ADVANCE"
                  ? "50% Advance payment verified successfully! Your stay reservation is confirmed."
                  : option === "BALANCE"
                  ? "Remaining balance paid in full! Your stay is completely settled."
                  : "Payment verified successfully! Your stay reservation is confirmed."
              );
            }
          } catch {
            setPaymentActionError("Network error verifying payment. Please refresh the page.");
          } finally {
            setIsProcessingPayment(false);
          }
        },
        modal: {
          ondismiss: function () {
            setIsProcessingPayment(false);
          },
        },
      };

      const razorpayInstance = new (window as unknown as {
        Razorpay: new (opts: typeof options) => {
          on: (event: string, fn: (err: { error?: { description?: string } }) => void) => void;
          open: () => void;
        };
      }).Razorpay(options);

      razorpayInstance.on("payment.failed", function (resp) {
        setPaymentActionError(resp?.error?.description || "Payment failed or was declined.");
        setIsProcessingPayment(false);
      });

      razorpayInstance.open();
    } catch {
      setPaymentActionError("An unexpected error occurred while starting payment.");
      setIsProcessingPayment(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFBF9] dark:bg-[#171717]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#202020] dark:border-[#EFA1AA] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs uppercase tracking-[0.2em] text-[#555555] dark:text-[#BDBDBD]">
            Verifying Reservation Details...
          </span>
        </div>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="min-h-screen bg-[#FCFBF9] dark:bg-[#171717] text-[#202020] dark:text-[#FCFBF8] flex flex-col justify-between">
        <header className="w-full border-b border-[#E8E8E8] dark:border-[#383838] bg-white/90 dark:bg-[#202020]/90 backdrop-blur-md py-3.5 px-4 sm:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
            <DarangaLogo variant="horizontal" size="sm" asLink={true} />
            <Link
              href="/account/bookings"
              className="text-xs uppercase tracking-[0.18em] font-medium text-[#555555] dark:text-[#BDBDBD] hover:text-[#202020] dark:hover:text-[#FCFBF8] transition-colors"
            >
              ← My Bookings
            </Link>
          </div>
        </header>

        <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-16">
          <div className="p-8 sm:p-12 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] text-center space-y-6 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-[#C94A4A]/10 text-[#C94A4A] border border-[#C94A4A]/20 flex items-center justify-center mx-auto">
              <XCircle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#C94A4A]">
                Access Error
              </span>
              <h1 className="font-serif text-3xl font-light text-[#202020] dark:text-[#FCFBF8]">
                Booking Not Available
              </h1>
              <p className="text-xs sm:text-sm text-[#555555] dark:text-[#BDBDBD] max-w-md mx-auto font-light">
                {error || "The requested booking reservation could not be found or does not belong to your account."}
              </p>
            </div>

            <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/account/bookings"
                className="px-6 py-3 rounded-xl bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] text-xs font-semibold uppercase tracking-[0.18em] transition-all shadow-sm inline-flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to My Bookings</span>
              </Link>
              <Link
                href="/villas"
                className="px-6 py-3 rounded-xl border border-[#DCDCDC] dark:border-[#383838] text-xs font-semibold uppercase tracking-[0.18em] text-[#202020] dark:text-[#FCFBF8] hover:border-[#202020] dark:hover:border-[#EFA1AA] transition-colors"
              >
                Explore Villas
              </Link>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    );
  }

  // Duration & Dates
  const checkInDateObj = new Date(booking.checkIn);
  const checkOutDateObj = new Date(booking.checkOut);
  const diffTime = Math.max(0, checkOutDateObj.getTime() - checkInDateObj.getTime());
  const nights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));

  const checkInFormatted = checkInDateObj.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const checkOutFormatted = checkOutDateObj.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  // Status checks
  const isPaidInFull = booking.paymentStatus === "PAID" && booking.status === "CONFIRMED";
  const isPartiallyPaid =
    booking.paymentStatus === "PARTIALLY_PAID" && booking.status === "CONFIRMED";
  const isPendingApproval = booking.status === "PENDING_APPROVAL";
  const isApproved = booking.status === "APPROVED";
  const isRejected = booking.status === "REJECTED";
  const isCancelled = booking.status === "CANCELLED";

  const holdExpiresMs = booking.paymentHoldExpiresAt
    ? new Date(booking.paymentHoldExpiresAt).getTime()
    : 0;
  const remainingMs = Math.max(0, holdExpiresMs - nowMs);
  const isHoldExpired = Boolean(
    (booking.status === "APPROVED" || booking.status === "PENDING") &&
      booking.paymentHoldExpiresAt &&
      remainingMs <= 0
  ) || booking.status === "EXPIRED";

  const remainingSecondsTotal = Math.floor(remainingMs / 1000);
  const remainingMinutes = Math.floor(remainingSecondsTotal / 60);
  const remainingSeconds = remainingSecondsTotal % 60;
  const formattedTimer = `${String(remainingMinutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;

  const villaName = booking.villa?.title || booking.villa?.name || "Daranga Villa Residence";
  const villaSlug = booking.villa?.slug || "";
  const villaImage =
    booking.villa?.heroImage ||
    (Array.isArray(booking.villa?.images) && booking.villa.images.length > 0
      ? typeof booking.villa.images[0] === "string"
        ? booking.villa.images[0]
        : (booking.villa.images[0] as { url?: string })?.url || ""
      : "") ||
    "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80";

  const villaLocation = getVillaAddress(
    booking.villa?.location,
    booking.villa?.address || booking.villa?.city || "Udaipur, Rajasthan"
  );
  const bookingReference = `#${(booking.id || booking._id || "").slice(-8).toUpperCase()}`;

  const advancePaymentAmount = Math.round(booking.totalAmount * 0.5);
  const fullPaymentAmount = booking.totalAmount;
  const remainingDue = booking.remainingAmount ?? (booking.totalAmount - (booking.amountPaid || 0));

  return (
    <div className="min-h-screen bg-[#FCFBF8] dark:bg-[#171717] text-[#202020] dark:text-[#FCFBF8] flex flex-col justify-between">
      {/* Top Header Bar */}
      <header className="w-full border-b border-[#E8E6E2] dark:border-[#383633] bg-white/90 dark:bg-[#202020]/90 backdrop-blur-md py-3.5 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <DarangaLogo variant="horizontal" size="sm" asLink={true} />
          
          <div className="flex items-center gap-3">
            <Link
              href="/account/bookings"
              className="text-xs uppercase tracking-[0.18em] font-medium text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] dark:hover:text-[#FCFBF8] transition-colors"
            >
              ← My Bookings
            </Link>
            <Link
              href="/villas"
              className="px-3.5 py-1.5 rounded-xl bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold uppercase tracking-wider transition-all shadow-xs"
            >
              Explore Villas
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-3 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-16">
        {/* Navigation Breadcrumb */}
        <div className="mb-4 sm:mb-6">
          <Link
            href="/account/bookings"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] dark:hover:text-[#FCFBF8] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My Bookings</span>
          </Link>
        </div>

        {/* Global Action Alerts */}
        {paymentSuccessNote && (
          <div className="mb-6 p-4 bg-[#3F7658]/10 border border-[#3F7658]/30 rounded-2xl flex items-center gap-3 text-xs text-[#3F7658] font-medium animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{paymentSuccessNote}</span>
          </div>
        )}
        {paymentActionError && (
          <div className="mb-6 p-4 bg-[#C94A4A]/10 border border-[#C94A4A]/30 rounded-2xl flex items-center gap-3 text-xs text-[#C94A4A] font-medium animate-in fade-in">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{paymentActionError}</span>
          </div>
        )}

        {/* Main Status Header Card */}
        <div className="p-4 sm:p-8 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] shadow-sm mb-6 sm:mb-8 space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 sm:pb-6 border-b border-[#E8E8E8] dark:border-[#383838]">
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4">
              <div
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center border flex-shrink-0 ${
                  isPaidInFull || isPartiallyPaid
                    ? "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/30"
                    : isRejected || isCancelled
                    ? "bg-[#C94A4A]/10 text-[#C94A4A] border-[#C94A4A]/30"
                    : isHoldExpired
                    ? "bg-[#999999]/10 text-[#777777] border-[#DCDCDC]"
                    : "bg-[#D9822B]/10 text-[#D9822B] border-[#D9822B]/30"
                }`}
              >
                {isPaidInFull || isPartiallyPaid ? (
                  <CheckCircle2 className="w-6 h-6 sm:w-8 sm:h-8 text-[#3F7658]" />
                ) : isRejected || isCancelled || isHoldExpired ? (
                  <XCircle className="w-6 h-6 sm:w-8 sm:h-8" />
                ) : (
                  <Clock className="w-6 h-6 sm:w-8 sm:h-8 text-[#D9822B]" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[9px] sm:text-[10px] font-semibold tracking-[0.18em] px-2.5 py-0.5 rounded-full border ${
                      isPaidInFull
                        ? "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/30"
                        : isPartiallyPaid
                        ? "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/30"
                        : isApproved
                        ? "bg-[#D9822B]/10 text-[#D9822B] border-[#D9822B]/30 animate-pulse"
                        : isPendingApproval
                        ? "bg-[#D9822B]/10 text-[#D9822B] border-[#D9822B]/30"
                        : isRejected || isCancelled
                        ? "bg-[#C94A4A]/10 text-[#C94A4A] border-[#C94A4A]/30"
                        : isHoldExpired
                        ? "bg-[#999999]/10 text-[#777777] border-[#DCDCDC]"
                        : "bg-[#D9822B]/10 text-[#D9822B] border-[#D9822B]/30"
                    }`}
                  >
                    {isPaidInFull
                      ? "CONFIRMED • PAID IN FULL"
                      : isPartiallyPaid
                      ? "CONFIRMED • 50% ADVANCE PAID"
                      : isApproved
                      ? "APPROVED • ACTION REQUIRED"
                      : isPendingApproval
                      ? "AWAITING CONCIERGE APPROVAL"
                      : isRejected
                      ? "REQUEST DECLINED"
                      : isCancelled
                      ? "CANCELLED"
                      : isHoldExpired
                      ? "HOLD EXPIRED"
                      : booking.status}
                  </span>
                </div>

                <h1 className="font-serif text-xl sm:text-3xl font-light text-[#202020] dark:text-[#FCFBF8] mt-1 truncate">
                  {isPaidInFull
                    ? "Your Sanctuary Stay is Confirmed!"
                    : isPartiallyPaid
                    ? "Stay Confirmed with 50% Advance"
                    : isApproved
                    ? "Reservation Approved — Complete Payment"
                    : isPendingApproval
                    ? "Booking Request Under Review"
                    : isRejected
                    ? "Reservation Request Declined"
                    : isCancelled
                    ? "Reservation Cancelled"
                    : isHoldExpired
                    ? "Reservation Hold Expired"
                    : "Reservation Pending"}
                </h1>
              </div>
            </div>

            <div className="text-left sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 w-full sm:w-auto border-[#E8E8E8] dark:border-[#383838]">
              <span className="block text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[#555555] dark:text-[#999999]">
                Booking Reference
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-[#202020] dark:text-[#FCFBF8]">
                {bookingReference}
              </span>
            </div>
          </div>

          {/* Subtext description & Hold Timer */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p className="text-xs text-[#555555] dark:text-[#BDBDBD] font-light max-w-xl leading-relaxed">
              {isPaidInFull
                ? "Payment has been verified and your stay reservation is fully confirmed. We look forward to hosting you at Daranga Villa."
                : isPartiallyPaid
                ? `Your 50% advance payment has been secured. Your reservation is confirmed. The remaining balance of ₹${remainingDue.toLocaleString("en-IN")} can be settled prior to check-in.`
                : isApproved
                ? "Your booking request has been approved by our concierge. Choose whether to pay a 50% advance deposit or pay in full to secure your dates."
                : isPendingApproval
                ? "Your booking request is currently being reviewed by our concierge team to ensure villa readiness and bespoke accommodation."
                : isRejected
                ? "We regret to inform you that your booking request could not be accepted."
                : isCancelled
                ? "This booking reservation has been cancelled."
                : isHoldExpired
                ? "The temporary hold on your dates has expired. Please select your dates again to start a new reservation."
                : "Your reservation request is saved."}
            </p>

            {isApproved && !isHoldExpired && booking.paymentHoldExpiresAt && (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#FBE9DC] dark:bg-[#2A2016] border border-[#F6D2B8] dark:border-[#523A25] rounded-xl text-xs font-semibold text-[#D9822B] flex-shrink-0">
                <Clock className="w-4 h-4 text-[#D9822B] animate-pulse" />
                <span>Hold expires in {formattedTimer}</span>
              </div>
            )}
          </div>

          {/* Rejection Reason Notice */}
          {isRejected && booking.rejectionReason && (
            <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-xl space-y-1 text-xs">
              <span className="font-semibold uppercase tracking-wider text-[#C94A4A] block text-[10px]">
                Reason from Concierge:
              </span>
              <p className="text-[#C94A4A] font-light">{booking.rejectionReason}</p>
            </div>
          )}
        </div>

        {/* Content Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          
          {/* LEFT COLUMN: Villa Visual & Specs */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] overflow-hidden shadow-sm">
              <div className="relative h-48 sm:h-64 w-full bg-[#202020]">
                <Image
                  src={villaImage}
                  alt={villaName}
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <span className="text-[9px] sm:text-[10px] uppercase font-bold tracking-[0.2em] text-[#EFA1AA] block mb-0.5">
                    Private Villa Residence
                  </span>
                  <h3 className="font-serif text-lg sm:text-xl font-normal text-white truncate">
                    {villaName}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-white/80 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#EFA1AA]" />
                    <span>{villaLocation}</span>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3.5 text-xs">
                <div className="grid grid-cols-3 gap-2 text-center py-2 bg-[#FCFBF9] dark:bg-[#171717] rounded-xl border border-[#E8E8E8] dark:border-[#383838]">
                  <div>
                    <span className="block text-[9px] sm:text-[10px] text-[#555555] dark:text-[#999999] uppercase font-semibold">Guests</span>
                    <span className="font-medium text-[#202020] dark:text-[#FCFBF8] flex items-center justify-center gap-1 mt-0.5 text-[11px] sm:text-xs">
                      <Users className="w-3.5 h-3.5 text-[#202020] dark:text-[#FCFBF8]" />
                      {booking.guests} Max
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] sm:text-[10px] text-[#555555] dark:text-[#999999] uppercase font-semibold">Bedrooms</span>
                    <span className="font-medium text-[#202020] dark:text-[#FCFBF8] flex items-center justify-center gap-1 mt-0.5 text-[11px] sm:text-xs">
                      <Bed className="w-3.5 h-3.5 text-[#202020] dark:text-[#FCFBF8]" />
                      {booking.villa?.bedrooms || 2} Beds
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] sm:text-[10px] text-[#555555] dark:text-[#999999] uppercase font-semibold">Baths</span>
                    <span className="font-medium text-[#202020] dark:text-[#FCFBF8] flex items-center justify-center gap-1 mt-0.5 text-[11px] sm:text-xs">
                      <Bath className="w-3.5 h-3.5 text-[#202020] dark:text-[#FCFBF8]" />
                      {booking.villa?.bathrooms || 2} Baths
                    </span>
                  </div>
                </div>

                {villaSlug && (
                  <Link
                    href={`/villas/${villaSlug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#202020] dark:text-[#FCFBF8] hover:text-[#EFA1AA] transition-colors pt-1"
                  >
                    <span>View Villa Sanctuary Details</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>

            {/* Status History Audit Trail */}
            {booking.statusHistory && booking.statusHistory.length > 0 && (
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] shadow-sm space-y-3 text-xs">
                <h4 className="font-serif text-sm font-medium text-[#202020] dark:text-[#FCFBF8] flex items-center gap-2 pb-2 border-b border-[#E8E8E8] dark:border-[#383838]">
                  <History className="w-4 h-4 text-[#777777]" />
                  <span>Reservation Timeline</span>
                </h4>
                <div className="space-y-2.5">
                  {booking.statusHistory.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-[11px]">
                      <div className="w-2 h-2 rounded-full bg-[#D9822B] mt-1 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between items-baseline gap-2">
                          <span className="font-semibold text-[#202020] dark:text-[#FCFBF8]">
                            {step.status}
                          </span>
                          <span className="text-[10px] text-[#888888] font-mono">
                            {new Date(step.changedAt).toLocaleTimeString("en-GB", {
                              hour: "2-digit",
                              minute: "2-digit",
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        </div>
                        {step.notes && <p className="text-[#666666] dark:text-[#AAAAAA] mt-0.5">{step.notes}</p>}
                        {step.reason && (
                          <p className="text-[#C94A4A] mt-0.5">Reason: {step.reason}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Reservation Summary & Payment Actions */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Stay Dates Card */}
            <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] shadow-sm space-y-4 sm:space-y-5">
              <h3 className="font-serif text-base sm:text-lg font-normal text-[#202020] dark:text-[#FCFBF8] pb-3 border-b border-[#E8E8E8] dark:border-[#383838] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#202020] dark:text-[#EFA1AA]" />
                <span>Stay Schedule</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="p-3.5 sm:p-4 rounded-xl bg-[#FCFBF9] dark:bg-[#171717] border border-[#E8E8E8] dark:border-[#383838] space-y-1">
                  <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[#555555] dark:text-[#999999]">
                    Check-In Date
                  </span>
                  <div className="font-serif text-sm sm:text-base font-medium text-[#202020] dark:text-[#FCFBF8]">
                    {checkInFormatted}
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-[#555555] dark:text-[#999999] block">
                    From 2:00 PM
                  </span>
                </div>

                <div className="p-3.5 sm:p-4 rounded-xl bg-[#FCFBF9] dark:bg-[#171717] border border-[#E8E8E8] dark:border-[#383838] space-y-1">
                  <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[#555555] dark:text-[#999999]">
                    Check-Out Date
                  </span>
                  <div className="font-serif text-sm sm:text-base font-medium text-[#202020] dark:text-[#FCFBF8]">
                    {checkOutFormatted}
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-[#555555] dark:text-[#999999] block">
                    Until 11:00 AM
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1 sm:pt-2">
                <span className="text-[#555555] dark:text-[#999999]">Total Duration:</span>
                <span className="font-medium text-[#202020] dark:text-[#FCFBF8]">
                  {nights} Night{nights > 1 ? "s" : ""} • {booking.guests} Guests
                </span>
              </div>
            </div>

            {/* Night-by-Night Pricing Schedule */}
            {booking.nightlyRates && booking.nightlyRates.length > 0 && (
              <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] shadow-sm space-y-3 text-xs">
                <h3 className="font-serif text-sm sm:text-base font-normal text-[#202020] dark:text-[#FCFBF8] pb-2 border-b border-[#E8E8E8] dark:border-[#383838] flex items-center justify-between">
                  <span>Nightly Rate Schedule</span>
                  <span className="text-[10px] text-[#777777] font-sans font-light">
                    {nights} nights
                  </span>
                </h3>

                <div className="divide-y divide-[#E8E8E8] dark:divide-[#383838] max-h-48 overflow-y-auto pr-1">
                  {booking.nightlyRates.map((nr) => (
                    <div key={nr.date} className="py-2 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#202020] dark:text-[#FCFBF8]">
                          {new Date(nr.date + "T00:00:00Z").toLocaleDateString("en-GB", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                        {nr.ruleType && (
                          <span className="text-[8px] px-1.5 py-0.2 rounded bg-[#D9822B]/10 text-[#D9822B] font-semibold uppercase tracking-wider">
                            {nr.ruleType.replace("_", " ")}
                          </span>
                        )}
                      </div>
                      <span className="font-mono font-medium text-[#202020] dark:text-[#FCFBF8]">
                        ₹{nr.price.toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Financial Summary & Breakdown */}
            <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] shadow-sm space-y-4 text-xs">
              <h3 className="font-serif text-base sm:text-lg font-normal text-[#202020] dark:text-[#FCFBF8] pb-3 border-b border-[#E8E8E8] dark:border-[#383838] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#202020] dark:text-[#EFA1AA]" />
                <span>Financial &amp; Payment Summary</span>
              </h3>

              <div className="space-y-2.5">
                <div className="flex justify-between items-center text-[#555555] dark:text-[#999999]">
                  <span>Total Quoted Reservation Amount</span>
                  <span className="font-serif text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                    ₹{booking.totalAmount?.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex justify-between items-center text-[#555555] dark:text-[#999999]">
                  <span>Amount Paid So Far</span>
                  <span className="font-mono font-semibold text-[#3F7658]">
                    ₹{(booking.amountPaid || 0).toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex justify-between items-center text-[#555555] dark:text-[#999999]">
                  <span>Outstanding Balance Due</span>
                  <span className="font-mono font-semibold text-[#202020] dark:text-[#FCFBF8]">
                    ₹{remainingDue.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-[#E8E8E8] dark:border-[#383838] text-[11px]">
                  <span className="text-[#555555] dark:text-[#999999]">Payment Status</span>
                  <span
                    className={`px-3 py-0.5 rounded-full font-semibold uppercase tracking-wider border ${
                      isPaidInFull
                        ? "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/30"
                        : isPartiallyPaid
                        ? "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/30"
                        : isHoldExpired
                        ? "bg-[#999999]/10 text-[#777777] border-[#DCDCDC]"
                        : "bg-[#D9822B]/10 text-[#D9822B] border-[#D9822B]/30"
                    }`}
                  >
                    {booking.paymentStatus}
                  </span>
                </div>
              </div>
            </div>

            {/* ACTION CARD: When APPROVED, show 50% vs 100% Payment Selector */}
            {isApproved && !isHoldExpired && (
              <div className="p-4 sm:p-6 rounded-2xl bg-[#FCFBF9] dark:bg-[#1C1C1C] border-2 border-[#D9822B]/40 shadow-md space-y-5 animate-in fade-in">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[#D9822B]">
                    <ShieldCheck className="w-5 h-5 flex-shrink-0" />
                    <h3 className="font-serif text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                      Complete Your Reservation
                    </h3>
                  </div>
                  <p className="text-xs text-[#555555] dark:text-[#AAAAAA] leading-relaxed">
                    Select your preferred payment structure below. Razorpay standard checkout will open securely to confirm your reservation.
                  </p>
                </div>

                {/* Option Selector Radio Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Option A: 50% Advance */}
                  <button
                    type="button"
                    onClick={() => setSelectedPaymentOption("ADVANCE")}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedPaymentOption === "ADVANCE"
                        ? "bg-white dark:bg-[#202020] border-[#D9822B] shadow-sm ring-1 ring-[#D9822B]"
                        : "bg-white/50 dark:bg-[#202020]/50 border-[#E8E8E8] dark:border-[#383838] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#D9822B]">
                        Option A
                      </span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          selectedPaymentOption === "ADVANCE"
                            ? "border-[#D9822B] bg-[#D9822B] text-white"
                            : "border-[#CCCCCC]"
                        }`}
                      >
                        {selectedPaymentOption === "ADVANCE" && "✓"}
                      </span>
                    </div>
                    <div className="font-serif text-base font-bold text-[#202020] dark:text-[#FCFBF8]">
                      Pay 50% Advance
                    </div>
                    <div className="font-mono text-sm font-semibold text-[#3F7658] mt-1">
                      ₹{advancePaymentAmount.toLocaleString("en-IN")}
                    </div>
                    <p className="text-[10px] text-[#777777] mt-1.5 leading-snug">
                      Lock in dates today. Balance of ₹{(booking.totalAmount - advancePaymentAmount).toLocaleString("en-IN")} due later.
                    </p>
                  </button>

                  {/* Option B: 100% Full Payment */}
                  <button
                    type="button"
                    onClick={() => setSelectedPaymentOption("FULL")}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedPaymentOption === "FULL"
                        ? "bg-white dark:bg-[#202020] border-[#D9822B] shadow-sm ring-1 ring-[#D9822B]"
                        : "bg-white/50 dark:bg-[#202020]/50 border-[#E8E8E8] dark:border-[#383838] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#D9822B]">
                        Option B
                      </span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          selectedPaymentOption === "FULL"
                            ? "border-[#D9822B] bg-[#D9822B] text-white"
                            : "border-[#CCCCCC]"
                        }`}
                      >
                        {selectedPaymentOption === "FULL" && "✓"}
                      </span>
                    </div>
                    <div className="font-serif text-base font-bold text-[#202020] dark:text-[#FCFBF8]">
                      Pay 100% in Full
                    </div>
                    <div className="font-mono text-sm font-semibold text-[#202020] dark:text-[#FCFBF8] mt-1">
                      ₹{fullPaymentAmount.toLocaleString("en-IN")}
                    </div>
                    <p className="text-[10px] text-[#777777] mt-1.5 leading-snug">
                      Settle complete stay in one payment with zero balance due.
                    </p>
                  </button>
                </div>

                {/* Checkout CTA */}
                <button
                  type="button"
                  onClick={() => handleInitiatePayment(selectedPaymentOption)}
                  disabled={isProcessingPayment}
                  className="w-full py-4 bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020] text-xs uppercase tracking-[0.2em] font-bold rounded-xl shadow-lg disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isProcessingPayment ? (
                    <>
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>OPENING SECURE CHECKOUT...</span>
                    </>
                  ) : (
                    <span>
                      PROCEED TO PAY ₹
                      {(selectedPaymentOption === "ADVANCE"
                        ? advancePaymentAmount
                        : fullPaymentAmount
                      ).toLocaleString("en-IN")}
                    </span>
                  )}
                </button>
              </div>
            )}

            {/* ACTION CARD: When PARTIALLY_PAID, offer Remaining Balance Payment */}
            {isPartiallyPaid && remainingDue > 0 && (
              <div className="p-4 sm:p-6 rounded-2xl bg-[#FCFBF9] dark:bg-[#1C1C1C] border border-[#3F7658]/30 shadow-md space-y-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#3F7658]">
                    Outstanding Stay Settlement
                  </span>
                  <h3 className="font-serif text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                    Pay Remaining Balance
                  </h3>
                  <p className="text-xs text-[#555555] dark:text-[#AAAAAA]">
                    Your 50% advance has confirmed your sanctuary dates. You may clear your remaining balance of ₹{remainingDue.toLocaleString("en-IN")} at any time prior to arrival.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleInitiatePayment("BALANCE")}
                  disabled={isProcessingPayment}
                  className="w-full py-3.5 bg-[#3F7658] hover:bg-[#326046] text-[#FFFFFF] text-xs uppercase tracking-[0.2em] font-bold rounded-xl shadow-md disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isProcessingPayment ? (
                    <>
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>OPENING CHECKOUT...</span>
                    </>
                  ) : (
                    <span>SETTLE REMAINING BALANCE (₹{remainingDue.toLocaleString("en-IN")})</span>
                  )}
                </button>
              </div>
            )}

            {/* Past Transaction History Table */}
            {booking.payments && booking.payments.length > 0 && (
              <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] shadow-sm space-y-3 text-xs">
                <h3 className="font-serif text-sm sm:text-base font-normal text-[#202020] dark:text-[#FCFBF8] pb-2 border-b border-[#E8E8E8] dark:border-[#383838]">
                  Verified Payment Transactions
                </h3>
                <div className="divide-y divide-[#E8E8E8] dark:divide-[#383838]">
                  {booking.payments.map((p, idx) => (
                    <div key={idx} className="py-2.5 flex items-center justify-between text-[11px]">
                      <div>
                        <div className="flex items-center gap-1.5 font-medium text-[#202020] dark:text-[#FCFBF8]">
                          <span>{p.paymentOption === "ADVANCE" ? "50% Advance" : p.paymentOption === "BALANCE" ? "Remaining Balance" : "Full Stay"}</span>
                          <span className="px-1.5 py-0.2 rounded text-[8px] font-bold bg-[#3F7658]/10 text-[#3F7658]">
                            SUCCESS
                          </span>
                        </div>
                        <span className="text-[10px] text-[#777777] font-mono block mt-0.5">
                          ID: {p.paymentId}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-[#202020] dark:text-[#FCFBF8] block">
                          ₹{p.amount?.toLocaleString("en-IN")}
                        </span>
                        <span className="text-[9px] text-[#888888]">
                          {new Date(p.createdAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Navigation & Action Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <Link
                href="/account/bookings"
                className="w-full sm:w-auto text-center px-5 py-2.5 rounded-xl border border-[#DCDCDC] dark:border-[#383838] text-xs font-semibold uppercase tracking-[0.16em] text-[#202020] dark:text-[#FCFBF8] hover:border-[#202020] dark:hover:border-[#EFA1AA] transition-colors min-h-[42px] flex items-center justify-center cursor-pointer"
              >
                Back to My Bookings
              </Link>

              {isHoldExpired ? (
                <Link
                  href={villaSlug ? `/villas/${villaSlug}` : "/villas"}
                  className="w-full sm:w-auto text-center px-5 py-2.5 rounded-xl bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] text-xs font-semibold uppercase tracking-[0.16em] transition-all shadow-sm min-h-[42px] flex items-center justify-center cursor-pointer"
                >
                  Select Dates Again
                </Link>
              ) : (
                <Link
                  href="/villas"
                  className="w-full sm:w-auto text-center px-5 py-2.5 rounded-xl bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] text-xs font-semibold uppercase tracking-[0.16em] transition-all shadow-sm min-h-[42px] flex items-center justify-center cursor-pointer"
                >
                  Explore Other Villas
                </Link>
              )}
            </div>

          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
