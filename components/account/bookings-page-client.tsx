"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import { Calendar, ArrowRight, Users, MapPin } from "lucide-react";

interface BookingItem {
  id: string;
  villa: {
    _id?: string;
    id?: string;
    title?: string;
    name?: string;
    slug?: string;
    images?: (string | { url?: string })[];
    heroImage?: string;
    address?: string;
    city?: string;
    location?: string | { address?: string; city?: string };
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
  status: string;
  paymentStatus: string;
  paymentHoldExpiresAt?: string;
  createdAt: string;
}

type StayFilterTab = "ALL" | "UPCOMING" | "PAST" | "CANCELLED";

const TAB_LABELS: Record<StayFilterTab, string> = {
  ALL: "All",
  UPCOMING: "Upcoming",
  PAST: "Past",
  CANCELLED: "Closed",
};

export function BookingsPageClient() {
  const router = useRouter();
  const { customer, firebaseUser, idToken, loading } = useCustomerAuth();

  const [stayFilter, setStayFilter] = useState<StayFilterTab>("ALL");
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loadingBookings, setLoadingBookings] = useState<boolean>(true);
  const [nowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!loading && !firebaseUser) {
      router.push("/login?redirect=/account/bookings");
    }
  }, [loading, firebaseUser, router]);

  useEffect(() => {
    async function fetchBookings() {
      if (!idToken) return;
      setLoadingBookings(true);
      try {
        const res = await fetch("/api/customer/bookings", {
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setBookings(data.bookings || []);
        }
      } catch (err) {
        console.error("Failed to load customer bookings:", err);
      } finally {
        setLoadingBookings(false);
      }
    }

    if (idToken) {
      fetchBookings();
    }
  }, [idToken]);

  if (loading || (!customer && !firebaseUser)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFBF9] dark:bg-[#171717]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-7 h-7 border-2 border-[#202020] dark:border-[#EFA1AA] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs tracking-wider text-[#66635F] dark:text-[#BDBDBD]">
            Loading your bookings...
          </span>
        </div>
      </div>
    );
  }

  const todayStr = new Date().toISOString().split("T")[0];

  const isClosedStatus = (b: BookingItem) => {
    const holdExpiresMs = b.paymentHoldExpiresAt
      ? new Date(b.paymentHoldExpiresAt).getTime()
      : 0;
    const expired =
      Boolean(
        (b.status === "APPROVED" || b.status === "PENDING") &&
          b.paymentHoldExpiresAt &&
          holdExpiresMs <= nowMs
      ) || b.status === "EXPIRED";
    return (
      b.status === "CANCELLED" || b.status === "REJECTED" || expired
    );
  };

  const upcomingCount = bookings.filter(
    (b) => !isClosedStatus(b) && b.checkOut.split("T")[0] >= todayStr
  ).length;
  const pastCount = bookings.filter(
    (b) => !isClosedStatus(b) && b.checkOut.split("T")[0] < todayStr
  ).length;
  const closedCount = bookings.filter(isClosedStatus).length;

  const filteredBookings = bookings.filter((b) => {
    if (stayFilter === "ALL") return true;
    if (stayFilter === "CANCELLED") return isClosedStatus(b);
    if (stayFilter === "UPCOMING") {
      return !isClosedStatus(b) && b.checkOut.split("T")[0] >= todayStr;
    }
    if (stayFilter === "PAST") {
      return !isClosedStatus(b) && b.checkOut.split("T")[0] < todayStr;
    }
    return true;
  });

  const tabCounts: Record<StayFilterTab, number> = {
    ALL: bookings.length,
    UPCOMING: upcomingCount,
    PAST: pastCount,
    CANCELLED: closedCount,
  };

  return (
    <div className="min-h-screen bg-[#FCFBF9] dark:bg-[#171717] text-[#202020] dark:text-[#FCFBF8] flex flex-col justify-between transition-colors duration-200">
      <Navbar transparentOnTop={false} />

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-20">
        {/* Clean Sober Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E8E8E8] dark:border-[#383838]">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C89D7C] dark:text-[#EFA1AA] block">
              YOUR RESERVATIONS
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#202020] dark:text-[#FCFBF9]">
              My Bookings
            </h1>
            <p className="text-xs sm:text-sm text-[#66635F] dark:text-[#BDBDBD]">
              Track approval requests, payment status, and upcoming stays.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-end">
            <Link
              href="/account"
              className="px-4 py-2 rounded-full border border-[#DCDCDC] dark:border-[#383838] bg-white dark:bg-[#202020] hover:border-[#202020] dark:hover:border-white text-xs font-medium text-[#202020] dark:text-[#FCFBF9] transition-colors"
            >
              Profile
            </Link>
            <Link
              href="/villas"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#202020] dark:bg-[#FCFBF9] text-white dark:text-[#202020] hover:opacity-90 text-xs font-semibold transition-all"
            >
              <span>Browse Villas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Clean Filter Tabs */}
        <div className="flex items-center justify-between gap-4 py-5 overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-2">
            {(["ALL", "UPCOMING", "PAST", "CANCELLED"] as StayFilterTab[]).map(
              (tab) => {
                const isActive = stayFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStayFilter(tab)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer border ${
                      isActive
                        ? "bg-[#202020] dark:bg-[#FCFBF9] text-white dark:text-[#202020] border-[#202020] dark:border-[#FCFBF9]"
                        : "bg-white dark:bg-[#202020] text-[#555555] dark:text-[#BDBDBD] border-[#E8E8E8] dark:border-[#383838] hover:border-[#202020] dark:hover:border-white"
                    }`}
                  >
                    <span>{TAB_LABELS[tab]}</span>
                    <span
                      className={`text-[10px] tabular-nums ${
                        isActive
                          ? "text-white/75 dark:text-[#202020]/70"
                          : "text-[#888888]"
                      }`}
                    >
                      {tabCounts[tab]}
                    </span>
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* Bookings List */}
        {loadingBookings ? (
          <div className="py-16 text-center space-y-3 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838]">
            <div className="w-7 h-7 border-2 border-[#202020] dark:border-[#EFA1AA] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-[#66635F] dark:text-[#BDBDBD]">
              Loading your bookings...
            </p>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="py-14 px-6 text-center rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#FCFBF9] dark:bg-[#171717] border border-[#E8E8E8] dark:border-[#383838] flex items-center justify-center mx-auto text-[#777777]">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="font-serif text-xl font-normal text-[#202020] dark:text-[#FCFBF8]">
                No {TAB_LABELS[stayFilter].toLowerCase()} bookings yet
              </h2>
              <p className="text-xs sm:text-sm text-[#66635F] dark:text-[#BDBDBD] max-w-sm mx-auto">
                {stayFilter === "ALL"
                  ? "Explore our Udaipur villas to submit your first stay request."
                  : `You don't have any ${TAB_LABELS[stayFilter].toLowerCase()} reservations right now.`}
              </p>
            </div>
            <Link
              href="/villas"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#202020] dark:bg-[#FCFBF9] text-white dark:text-[#202020] text-xs font-semibold transition-all hover:opacity-90"
            >
              <span>Explore Villas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-3.5 sm:space-y-4">
            {filteredBookings.map((booking) => {
              const checkInDateObj = new Date(booking.checkIn);
              const checkOutDateObj = new Date(booking.checkOut);

              const checkInDate = checkInDateObj.toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              });
              const checkOutDate = checkOutDateObj.toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              });

              const diffTime = Math.max(
                0,
                checkOutDateObj.getTime() - checkInDateObj.getTime()
              );
              const nights = Math.max(
                1,
                Math.round(diffTime / (1000 * 60 * 60 * 24))
              );

              const isPaidAndConfirmed =
                booking.paymentStatus === "PAID" &&
                booking.status === "CONFIRMED";
              const isPartiallyPaid =
                booking.paymentStatus === "PARTIALLY_PAID" &&
                booking.status === "CONFIRMED";
              const isPendingApproval = booking.status === "PENDING_APPROVAL";
              const isApproved = booking.status === "APPROVED";
              const isRejected = booking.status === "REJECTED";
              const isCancelled = booking.status === "CANCELLED";

              const holdExpiresMs = booking.paymentHoldExpiresAt
                ? new Date(booking.paymentHoldExpiresAt).getTime()
                : 0;
              const isHoldExpired =
                Boolean(
                  (booking.status === "APPROVED" ||
                    booking.status === "PENDING") &&
                    booking.paymentHoldExpiresAt &&
                    holdExpiresMs <= nowMs
                ) || booking.status === "EXPIRED";

              const villaName =
                booking.villa?.title ||
                booking.villa?.name ||
                "Daranga Villa Residence";
              const bookingRef = `#${booking.id.slice(-8).toUpperCase()}`;

              const rawLoc = booking.villa?.location;
              const villaLocation =
                booking.villa?.city ||
                (typeof rawLoc === "string"
                  ? rawLoc
                  : rawLoc && typeof rawLoc === "object"
                  ? rawLoc.city || rawLoc.address || ""
                  : "") ||
                "Udaipur";

              const thumbnailImage =
                booking.villa?.heroImage ||
                (Array.isArray(booking.villa?.images) &&
                booking.villa.images.length > 0
                  ? typeof booking.villa.images[0] === "string"
                    ? booking.villa.images[0]
                    : (booking.villa.images[0] as { url?: string })?.url || ""
                  : "") ||
                "/images/hero/heroimg.webp";

              let statusText = booking.status;
              let statusClasses =
                "bg-[#F7F7F6] text-[#555555] border-[#E8E8E8] dark:bg-[#171717] dark:text-[#BDBDBD] dark:border-[#383838]";

              if (isPaidAndConfirmed) {
                statusText = "Confirmed • Paid";
                statusClasses =
                  "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/25";
              } else if (isPartiallyPaid) {
                statusText = "Confirmed • 50% Advance";
                statusClasses =
                  "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/25";
              } else if (isApproved && !isHoldExpired) {
                statusText = "Approved • Pay Now";
                statusClasses =
                  "bg-[#D9822B]/10 text-[#B86919] dark:text-[#F6D2B8] border-[#D9822B]/25";
              } else if (isPendingApproval) {
                statusText = "Awaiting Approval";
                statusClasses =
                  "bg-[#D9822B]/10 text-[#B86919] dark:text-[#F6D2B8] border-[#D9822B]/25";
              } else if (isRejected) {
                statusText = "Declined";
                statusClasses =
                  "bg-[#C94A4A]/10 text-[#C94A4A] border-[#C94A4A]/25";
              } else if (isCancelled) {
                statusText = "Cancelled";
                statusClasses =
                  "bg-[#C94A4A]/10 text-[#C94A4A] border-[#C94A4A]/25";
              } else if (isHoldExpired) {
                statusText = "Expired";
                statusClasses =
                  "bg-[#999999]/10 text-[#777777] border-[#DCDCDC] dark:border-[#383838]";
              }

              return (
                <Link
                  key={booking.id}
                  href={`/account/bookings/${booking.id}`}
                  className="group block rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] hover:border-[#202020]/40 dark:hover:border-white/30 shadow-2xs hover:shadow-md transition-all p-4 sm:p-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
                    {/* Left: Thumbnail + Reservation Info */}
                    <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                      <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-[#EAE6E1] dark:bg-[#171717] flex-shrink-0">
                        <Image
                          src={thumbnailImage}
                          alt={villaName}
                          fill
                          sizes="96px"
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusClasses}`}
                          >
                            {statusText}
                          </span>
                          <span className="text-[11px] font-medium text-[#777777] dark:text-[#999999] tabular-nums">
                            {bookingRef}
                          </span>
                        </div>

                        <h2 className="font-serif text-lg sm:text-xl font-normal text-[#202020] dark:text-[#FCFBF8] truncate">
                          {villaName}
                        </h2>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#66635F] dark:text-[#BDBDBD]">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-[#C89D7C] dark:text-[#EFA1AA]" />
                            <span>
                              {checkInDate} – {checkOutDate} ({nights}n)
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Users className="w-3.5 h-3.5 text-[#C89D7C] dark:text-[#EFA1AA]" />
                            <span>{booking.guests} Guests</span>
                          </span>
                          <span className="hidden md:inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3.5 h-3.5 text-[#C89D7C] dark:text-[#EFA1AA]" />
                            <span className="truncate">{villaLocation}</span>
                          </span>
                        </div>

                        {isRejected && booking.rejectionReason && (
                          <p className="text-[11px] text-[#C94A4A] line-clamp-1 pt-0.5">
                            Reason: {booking.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right: Payment Summary & Clean Action */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-3 sm:pt-0 border-t sm:border-t-0 border-[#E8E8E8] dark:border-[#383838] flex-shrink-0">
                      <div className="sm:text-right">
                        <span className="block text-[10px] uppercase tracking-wider text-[#777777] font-medium">
                          {isPartiallyPaid ? "Paid / Balance Due" : "Total"}
                        </span>
                        <div className="font-serif text-xl sm:text-2xl text-[#202020] dark:text-[#FCFBF8] tabular-nums leading-tight">
                          {isPartiallyPaid ? (
                            <span>
                              ₹{booking.amountPaid?.toLocaleString("en-IN")}
                              <span className="block sm:inline text-xs font-sans text-[#B86919] dark:text-[#F6D2B8] sm:ml-1.5">
                                (Due ₹{booking.remainingAmount?.toLocaleString("en-IN")})
                              </span>
                            </span>
                          ) : (
                            `₹${booking.totalAmount?.toLocaleString("en-IN")}`
                          )}
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold transition-transform group-hover:translate-x-0.5 ${
                          isApproved && !isHoldExpired
                            ? "text-[#B86919] dark:text-[#EFA1AA]"
                            : isPartiallyPaid && (booking.remainingAmount || 0) > 0
                            ? "text-[#3F7658]"
                            : "text-[#202020] dark:text-[#FCFBF8]"
                        }`}
                      >
                        <span>
                          {isApproved && !isHoldExpired
                            ? "Complete Payment"
                            : isPartiallyPaid && (booking.remainingAmount || 0) > 0
                            ? "Pay Balance"
                            : "View Details"}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
