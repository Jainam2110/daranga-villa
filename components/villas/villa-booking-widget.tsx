"use client";

import React, { useState, useEffect, useCallback, createContext, useContext } from "react";
import Link from "next/link";
import { Villa } from "@/types/villa";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";

interface BlockedRange {
  startDate: string;
  endDate: string;
  type: string;
}

interface ConfirmedBookingDetails {
  _id?: string;
  id?: string;
  villaId: string;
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
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentHoldExpiresAt?: string;
  nightlyRates?: Array<{
    date: string;
    price: number;
    ruleType?: string;
    ruleName?: string;
  }>;
}

export interface RazorpayCallbackData {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/**
 * Helper to safely load official Razorpay Checkout SDK script (checkout.js)
 */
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

interface VillaBookingContextType {
  villa: Villa;
  villaId: string;
  currentMonthDate: Date;
  canGoPrevMonth: boolean;
  handlePrevMonth: () => void;
  handleNextMonth: () => void;
  checkIn: string;
  checkOut: string;
  hoverDate: string;
  setHoverDate: (date: string) => void;
  guests: number;
  setGuests: React.Dispatch<React.SetStateAction<number>>;
  currentStep: 1 | 2;
  setCurrentStep: React.Dispatch<React.SetStateAction<1 | 2>>;
  guestName: string;
  setGuestName: React.Dispatch<React.SetStateAction<string>>;
  guestEmail: string;
  setGuestEmail: React.Dispatch<React.SetStateAction<string>>;
  guestPhone: string;
  setGuestPhone: React.Dispatch<React.SetStateAction<string>>;
  blockedRanges: BlockedRange[];
  availabilityState: "IDLE" | "LOADING" | "AVAILABLE" | "UNAVAILABLE" | "ERROR";
  availabilityMessage: string;
  isSubmitting: boolean;
  isProcessingPayment: boolean;
  bookingError: string | null;
  setBookingError: React.Dispatch<React.SetStateAction<string | null>>;
  confirmedBooking: ConfirmedBookingDetails | null;
  razorpayCallbackData: RazorpayCallbackData | null;
  handleDateClick: (dateStr: string) => void;
  handleSubmitBooking: (e: React.FormEvent) => Promise<void>;
  handleInitiatePayment: (targetBooking?: ConfirmedBookingDetails) => Promise<void>;
  handleResetBooking: () => void;
  formatDateDisplay: (dateStr: string) => string;
  isPast: (dateStr: string) => boolean;
  isDateBlocked: (dateStr: string) => boolean;
  nights: number;
  totalPrice: number;
  serverPricing: {
    totalAmount: number;
    pricePerNight: number;
    nightlyRates: Array<{ date: string; price: number; ruleType?: string; ruleName?: string }>;
  } | null;
  clearDates: () => void;
}

const VillaBookingContext = createContext<VillaBookingContextType | null>(null);

export function useVillaBooking() {
  const ctx = useContext(VillaBookingContext);
  if (!ctx) {
    throw new Error("useVillaBooking must be used within a VillaBookingProvider");
  }
  return ctx;
}

export function VillaBookingProvider({
  villa,
  children,
}: {
  villa: Villa;
  children: React.ReactNode;
}) {
  const villaId = villa.id || (villa as unknown as { _id: string })._id;

  const formatDateISO = (d: Date): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const formatDateDisplay = (dateStr: string): string => {
    if (!dateStr) return "Select date";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    const year = parts[0];
    const monthIdx = parseInt(parts[1], 10) - 1;
    const day = parts[2];
    const monthAbbr = MONTH_NAMES[monthIdx]?.slice(0, 3) || "";
    return `${day} ${monthAbbr} ${year}`;
  };

  const parseISO = (str: string): Date => {
    const parts = str.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = formatDateISO(today);

  // Calendar month state
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );

  // Selections & Stepper State
  const [checkIn, setCheckIn] = useState<string>("");
  const [checkOut, setCheckOut] = useState<string>("");
  const [hoverDate, setHoverDate] = useState<string>("");
  const [guests, setGuests] = useState<number>(2);
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  const { customer, idToken } = useCustomerAuth();

  // Guest Contact Info
  const [guestName, setGuestName] = useState<string>(customer?.name || "");
  const [guestEmail, setGuestEmail] = useState<string>(customer?.email || "");
  const [guestPhone, setGuestPhone] = useState<string>(customer?.phone || "");
  const [syncedCustomerId, setSyncedCustomerId] = useState<string | undefined>(customer?.id);

  if (customer?.id && customer.id !== syncedCustomerId) {
    setSyncedCustomerId(customer.id);
    if (customer.name && !guestName) setGuestName(customer.name);
    if (customer.email && !guestEmail) setGuestEmail(customer.email);
    if (customer.phone && !guestPhone) setGuestPhone(customer.phone);
  }

  // Availability & Backend state
  const [blockedRanges, setBlockedRanges] = useState<BlockedRange[]>([]);
  const [availabilityState, setAvailabilityState] = useState<
    "IDLE" | "LOADING" | "AVAILABLE" | "UNAVAILABLE" | "ERROR"
  >("IDLE");
  const [availabilityMessage, setAvailabilityMessage] = useState<string>("");
  const [serverPricing, setServerPricing] = useState<{
    totalAmount: number;
    pricePerNight: number;
    nightlyRates: Array<{ date: string; price: number; ruleType?: string; ruleName?: string }>;
  } | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<ConfirmedBookingDetails | null>(null);
  const [razorpayCallbackData, setRazorpayCallbackData] = useState<RazorpayCallbackData | null>(null);

  // Fetch blocked / booked date ranges
  useEffect(() => {
    let isCancelled = false;
    async function loadBlockedRanges() {
      try {
        const res = await fetch(`/api/villas/${villaId}/availability`);
        const data = await res.json();
        if (!isCancelled && data.success && Array.isArray(data.blockedRanges)) {
          setBlockedRanges(data.blockedRanges);
        }
      } catch (err) {
        console.error("Failed to load villa blocked ranges:", err);
      }
    }
    void loadBlockedRanges();
    return () => {
      isCancelled = true;
    };
  }, [villaId]);

  const isPast = (dateStr: string) => dateStr < todayStr;

  const isDateBlocked = useCallback(
    (dateStr: string) => {
      return blockedRanges.some((r) => {
        if (r.type === "BLOCKED") {
          return dateStr >= r.startDate && dateStr <= r.endDate;
        }
        return dateStr >= r.startDate && dateStr < r.endDate;
      });
    },
    [blockedRanges]
  );

  const isRangeBlocked = useCallback(
    (startStr: string, endStr: string) => {
      const curr = parseISO(startStr);
      const end = parseISO(endStr);
      while (curr < end) {
        const s = formatDateISO(curr);
        if (isDateBlocked(s)) return true;
        curr.setDate(curr.getDate() + 1);
      }
      return false;
    },
    [isDateBlocked]
  );

  const calculateNights = (inDate: string, outDate: string) => {
    if (!inDate || !outDate || outDate <= inDate) return 0;
    const start = parseISO(inDate);
    const end = parseISO(outDate);
    const diffTime = end.getTime() - start.getTime();
    return Math.round(diffTime / (1000 * 60 * 60 * 24));
  };

  const nights = calculateNights(checkIn, checkOut);
  const totalPrice = serverPricing?.totalAmount ?? (nights * villa.pricePerNight);

  useEffect(() => {
    let isCancelled = false;
    if (!checkIn || !checkOut) {
      setServerPricing(null);
      return;
    }

    async function runCheck() {
      if (checkOut <= checkIn) {
        setAvailabilityState("ERROR");
        setAvailabilityMessage("Check-out date must be after check-in date.");
        setServerPricing(null);
        return;
      }

      setAvailabilityState("LOADING");
      setAvailabilityMessage("");

      try {
        const res = await fetch(
          `/api/villas/${villaId}/availability?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`
        );
        const data = await res.json();

        if (isCancelled) return;

        if (!res.ok) {
          setAvailabilityState("ERROR");
          setAvailabilityMessage(data.error || "Failed to check availability.");
          setServerPricing(null);
          return;
        }

        if (data.available) {
          setAvailabilityState("AVAILABLE");
          setAvailabilityMessage("Available for your selected dates");
          if (data.data?.totalAmount) {
            setServerPricing({
              totalAmount: data.data.totalAmount,
              pricePerNight: data.data.pricePerNight,
              nightlyRates: data.data.nightlyRates || [],
            });
          }
        } else {
          setAvailabilityState("UNAVAILABLE");
          setAvailabilityMessage(
            data.error || "Selected dates are unavailable for booking."
          );
          setServerPricing(null);
        }
      } catch {
        if (!isCancelled) {
          setAvailabilityState("ERROR");
          setAvailabilityMessage("Network error checking availability.");
          setServerPricing(null);
        }
      }
    }

    void runCheck();

    return () => {
      isCancelled = true;
    };
  }, [checkIn, checkOut, villaId, guests]);

  const handleDateClick = (dateStr: string) => {
    if (isPast(dateStr) || isDateBlocked(dateStr)) return;

    setBookingError(null);

    if (!checkIn || (checkIn && checkOut)) {
      setCheckIn(dateStr);
      setCheckOut("");
      setAvailabilityState("IDLE");
      setCurrentStep(1);
    } else if (checkIn && !checkOut) {
      if (dateStr <= checkIn) {
        setCheckIn(dateStr);
        setCheckOut("");
        setAvailabilityState("IDLE");
      } else {
        if (isRangeBlocked(checkIn, dateStr)) {
          setBookingError("Selected date range includes unavailable dates. Please choose another checkout date.");
          setCheckIn(dateStr);
          setCheckOut("");
        } else {
          setCheckOut(dateStr);
        }
      }
    }
  };

  const firstMonthOfToday = new Date(today.getFullYear(), today.getMonth(), 1);
  const canGoPrevMonth = currentMonthDate > firstMonthOfToday;

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    setCurrentMonthDate(
      new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() - 1, 1)
    );
  };

  const handleNextMonth = () => {
    setCurrentMonthDate(
      new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() + 1, 1)
    );
  };

  const clearDates = () => {
    setCheckIn("");
    setCheckOut("");
    setAvailabilityState("IDLE");
    setAvailabilityMessage("");
    setCurrentStep(1);
    setBookingError(null);
    setServerPricing(null);
  };

  /**
   * Launch Razorpay Standard Checkout Popup for a booking document
   */
  const handleInitiatePayment = async (targetBooking?: ConfirmedBookingDetails) => {
    const bookingToUse = targetBooking || confirmedBooking;
    const bookingId = bookingToUse?._id || bookingToUse?.id;

    if (!bookingId) {
      setBookingError("Booking reference not found. Please try again.");
      return;
    }

    if (!idToken) {
      setBookingError("Please sign in to your account to complete payment.");
      return;
    }

    setBookingError(null);
    setIsProcessingPayment(true);

    try {
      // 1. Ensure Razorpay Checkout script is loaded
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setBookingError("Unable to open payment SDK. Please check your network connection.");
        setIsProcessingPayment(false);
        setIsSubmitting(false);
        return;
      }

      // 2. Request Razorpay Order Creation from backend
      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({ bookingId }),
      });

      const orderData = await orderRes.json();

      if (!orderRes.ok || !orderData.success || !orderData.order) {
        setBookingError(orderData.error || "Unable to start payment. Please try again.");
        setIsProcessingPayment(false);
        setIsSubmitting(false);
        return;
      }

      const { order, keyId } = orderData;

      // 3. Initialize Razorpay Checkout Options
      const options = {
        key: keyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "Daranga Villa",
        description: `Stay reservation for ${villa.name}`,
        order_id: order.id,
        prefill: {
          name: guestName.trim() || bookingToUse?.guestName || "",
          email: guestEmail.trim() || bookingToUse?.guestEmail || "",
          contact: guestPhone.trim() || bookingToUse?.guestPhone || "",
        },
        theme: {
          color: "#202020", // Deep Charcoal luxury brand theme
        },
        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) {
          setIsProcessingPayment(true);
          setBookingError(null);

          try {
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
              },
              body: JSON.stringify({
                bookingId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();

            if (!verifyRes.ok || !verifyData.success) {
              setBookingError(verifyData.error || "Payment could not be verified. Your booking is still pending.");
              setIsProcessingPayment(false);
              setIsSubmitting(false);
              return;
            }

            setRazorpayCallbackData({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
            });

            if (verifyData.booking) {
              setConfirmedBooking(verifyData.booking);
            } else {
              setConfirmedBooking((prev) =>
                prev
                  ? {
                      ...prev,
                      status: "CONFIRMED",
                      paymentStatus: "PAID",
                      razorpayOrderId: response.razorpay_order_id,
                      razorpayPaymentId: response.razorpay_payment_id,
                    }
                  : prev
              );
            }
          } catch {
            setBookingError("Payment could not be verified due to a network error. Your booking is still pending.");
          } finally {
            setIsProcessingPayment(false);
            setIsSubmitting(false);
          }
        },
        modal: {
          ondismiss: function () {
            setBookingError("Payment was cancelled. Your booking is still pending.");
            setIsProcessingPayment(false);
            setIsSubmitting(false);
          },
        },
      };

      const razorpayInstance = new (window as unknown as {
        Razorpay: new (opts: typeof options) => {
          on: (event: string, fn: (err: { error?: { description?: string } }) => void) => void;
          open: () => void;
        };
      }).Razorpay(options);

      razorpayInstance.on("payment.failed", function (response) {
        const failureReason =
          response?.error?.description || "Payment failed or was declined. Please try again.";
        setBookingError(failureReason);
        setIsProcessingPayment(false);
        setIsSubmitting(false);
      });

      razorpayInstance.open();
    } catch {
      setBookingError("A network error occurred while launching payment.");
      setIsProcessingPayment(false);
      setIsSubmitting(false);
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);

    if (!checkIn || !checkOut) {
      setBookingError("Please select both check-in and check-out dates on the calendar.");
      return;
    }

    if (nights <= 0) {
      setBookingError("Check-out date must be after check-in date.");
      return;
    }

    if (availabilityState === "UNAVAILABLE") {
      setBookingError("Villa is unavailable for the selected dates.");
      return;
    }

    if (!guestName.trim() || !guestEmail.trim() || !guestPhone.trim()) {
      setBookingError("Please fill out all contact information fields.");
      return;
    }

    if (!customer || !idToken) {
      setBookingError("Please sign in or create an account to secure your reservation and proceed to payment.");
      return;
    }

    setIsSubmitting(true);

    if (confirmedBooking && (confirmedBooking._id || confirmedBooking.id)) {
      if (confirmedBooking.status === "APPROVED") {
        await handleInitiatePayment(confirmedBooking);
        return;
      }
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          villaId,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
          guestPhone: guestPhone.trim(),
          checkIn,
          checkOut,
          guests,
          customerId: customer?.id || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setBookingError(data.error || "Failed to create booking.");
        if (res.status === 409) {
          setAvailabilityState("UNAVAILABLE");
          setAvailabilityMessage("These dates are no longer available.");
        }
        setIsSubmitting(false);
        return;
      }

      const createdBooking: ConfirmedBookingDetails = data.data || data.booking;
      setConfirmedBooking(createdBooking);
      setIsSubmitting(false);
    } catch {
      setBookingError("A network error occurred while submitting your booking.");
      setIsSubmitting(false);
    }
  };

  const handleResetBooking = () => {
    setConfirmedBooking(null);
    setRazorpayCallbackData(null);
    clearDates();
    setGuestName("");
    setGuestEmail("");
    setGuestPhone("");
  };

  return (
    <VillaBookingContext.Provider
      value={{
        villa,
        villaId,
        currentMonthDate,
        canGoPrevMonth,
        handlePrevMonth,
        handleNextMonth,
        checkIn,
        checkOut,
        hoverDate,
        setHoverDate,
        guests,
        setGuests,
        currentStep,
        setCurrentStep,
        guestName,
        setGuestName,
        guestEmail,
        setGuestEmail,
        guestPhone,
        setGuestPhone,
        blockedRanges,
        availabilityState,
        availabilityMessage,
        isSubmitting,
        isProcessingPayment,
        bookingError,
        setBookingError,
        confirmedBooking,
        razorpayCallbackData,
        handleDateClick,
        handleSubmitBooking,
        handleInitiatePayment,
        handleResetBooking,
        formatDateDisplay,
        isPast,
        isDateBlocked,
        nights,
        totalPrice,
        serverPricing,
        clearDates,
      }}
    >
      {children}
    </VillaBookingContext.Provider>
  );
}

/**
 * 2-MONTH DESKTOP / 1-MONTH MOBILE CALENDAR COMPONENT
 */
export function VillaCalendar() {
  const {
    villa,
    currentMonthDate,
    canGoPrevMonth,
    handlePrevMonth,
    handleNextMonth,
    checkIn,
    checkOut,
    hoverDate,
    setHoverDate,
    handleDateClick,
    formatDateDisplay,
    isPast,
    isDateBlocked,
    nights,
    clearDates,
    guests,
    setGuests,
  } = useVillaBooking();

  const formatDateISO = (d: Date): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const month0Date = currentMonthDate;
  const month1Date = new Date(
    currentMonthDate.getFullYear(),
    currentMonthDate.getMonth() + 1,
    1
  );
  const month2Date = new Date(
    currentMonthDate.getFullYear(),
    currentMonthDate.getMonth() + 2,
    1
  );

  const getCalendarMonthGrid = (monthDate: Date) => {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const firstDayOfWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();

    const days: Array<{ dayNum: number; dateStr: string } | null> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      days.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      days.push({ dayNum: day, dateStr: formatDateISO(d) });
    }

    return {
      year,
      month,
      monthName: MONTH_NAMES[month],
      days,
    };
  };

  const month0Grid = getCalendarMonthGrid(month0Date);
  const month1Grid = getCalendarMonthGrid(month1Date);
  const month2Grid = getCalendarMonthGrid(month2Date);

  const renderSingleMonth = (
    grid: ReturnType<typeof getCalendarMonthGrid>,
    showPrevArrow: boolean,
    showNextArrow: boolean,
    showNextOnMobile: boolean = false
  ) => {
    return (
      <div className="w-full min-w-0 space-y-3">
        {/* Month Header */}
        <div className="flex items-center justify-between w-full min-w-0 pb-2 border-b border-[#E8E6E2]/80 dark:border-[#383633]">
          {showPrevArrow ? (
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={!canGoPrevMonth}
              className="w-8 h-8 rounded-full border border-[#E8E6E2] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] hover:border-[#202020] dark:hover:border-[#FCFBF8] transition-colors flex items-center justify-center text-xs font-bold disabled:opacity-20 disabled:pointer-events-none flex-shrink-0 cursor-pointer"
              aria-label="Previous Month"
            >
              &larr;
            </button>
          ) : (
            <div className="w-8 flex-shrink-0" />
          )}

          <h4 className="font-serif text-sm sm:text-base font-semibold text-[#202020] dark:text-[#FCFBF8] tracking-wide uppercase whitespace-nowrap truncate px-1 text-center flex-1 min-w-0">
            {grid.monthName} {grid.year}
          </h4>

          {showNextArrow ? (
            <button
              type="button"
              onClick={handleNextMonth}
              className="w-8 h-8 rounded-full border border-[#E8E6E2] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] hover:border-[#202020] dark:hover:border-[#FCFBF8] transition-colors flex items-center justify-center text-xs font-bold flex-shrink-0 cursor-pointer"
              aria-label="Next Month"
            >
              &rarr;
            </button>
          ) : showNextOnMobile ? (
            <button
              type="button"
              onClick={handleNextMonth}
              className="md:hidden w-8 h-8 rounded-full border border-[#E8E6E2] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] hover:border-[#202020] dark:hover:border-[#FCFBF8] transition-colors flex items-center justify-center text-xs font-bold flex-shrink-0 cursor-pointer"
              aria-label="Next Month"
            >
              &rarr;
            </button>
          ) : (
            <div className="w-8 flex-shrink-0" />
          )}
        </div>

        {/* Days of Week Header */}
        <div className="grid grid-cols-7 text-center w-full min-w-0 border-b border-[#E8E6E2]/60 dark:border-[#383633] pb-2">
          {DAY_NAMES.map((d) => (
            <span
              key={d}
              className="w-full min-w-0 text-center text-[9px] min-[360px]:text-[10px] sm:text-xs font-semibold text-[#66635F] dark:text-[#BDB8B0] uppercase tracking-normal truncate"
            >
              {d}
            </span>
          ))}
        </div>

        {/* Calendar Days */}
        <div className="grid grid-cols-7 text-center w-full min-w-0 gap-y-1">
          {grid.days.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="h-9 min-[380px]:h-10 sm:h-11 w-full min-w-0" />;
            }

            const { dayNum, dateStr } = cell;
            const past = isPast(dateStr);
            const blocked = isDateBlocked(dateStr);
            const isDisabled = past || blocked;

            const isCheckIn = checkIn === dateStr;
            const isCheckOut = checkOut === dateStr;
            const inSelectedRange =
              checkIn && checkOut && dateStr > checkIn && dateStr < checkOut;
            const inHoverRange =
              checkIn &&
              !checkOut &&
              hoverDate &&
              hoverDate > checkIn &&
              dateStr > checkIn &&
              dateStr < hoverDate;

            let containerBg = "";
            if (checkOut && checkIn) {
              if (isCheckIn) containerBg = "bg-[#F3C5C8] dark:bg-[#E8A0A8]/30 rounded-l-full";
              else if (isCheckOut) containerBg = "bg-[#F3C5C8] dark:bg-[#E8A0A8]/30 rounded-r-full";
              else if (inSelectedRange) containerBg = "bg-[#F3C5C8] dark:bg-[#E8A0A8]/30";
            } else if (checkIn && !checkOut && hoverDate && hoverDate > checkIn) {
              if (isCheckIn) containerBg = "bg-[#F3C5C8]/50 dark:bg-[#E8A0A8]/15 rounded-l-full";
              else if (dateStr === hoverDate) containerBg = "bg-[#F3C5C8]/50 dark:bg-[#E8A0A8]/15 rounded-r-full";
              else if (inHoverRange) containerBg = "bg-[#F3C5C8]/50 dark:bg-[#E8A0A8]/15";
            }

            let btnStyle =
              "text-[#202020] dark:text-[#FCFBF8] hover:bg-[#F7F6F3] dark:hover:bg-[#202020] rounded-full font-medium cursor-pointer";

            if (isDisabled) {
              btnStyle =
                "bg-[#F1F0ED] dark:bg-[#202020]/50 text-[#8A8782] line-through cursor-not-allowed pointer-events-none";
            } else if (isCheckIn || isCheckOut) {
              btnStyle =
                "bg-[#202020] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:text-[#202020] font-bold rounded-full shadow-md z-10 scale-105";
            }

            const ariaLabel = `${grid.monthName} ${dayNum}, ${grid.year}${
              isDisabled
                ? ", unavailable"
                : isCheckIn
                ? ", check-in"
                : isCheckOut
                ? ", check-out"
                : ", available"
            }`;

            return (
              <div
                key={dateStr}
                className={`h-9 min-[380px]:h-10 sm:h-11 w-full min-w-0 flex items-center justify-center relative ${containerBg}`}
              >
                <button
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleDateClick(dateStr)}
                  onMouseEnter={() => {
                    if (checkIn && !checkOut) setHoverDate(dateStr);
                  }}
                  onMouseLeave={() => {
                    if (checkIn && !checkOut) setHoverDate("");
                  }}
                  aria-label={ariaLabel}
                  className={`w-7 h-7 min-[380px]:w-8 min-[380px]:h-8 sm:w-9 sm:h-9 max-w-full flex flex-col items-center justify-center text-[11px] min-[380px]:text-xs sm:text-sm transition-all relative ${btnStyle}`}
                >
                  <span>{dayNum}</span>
                  {isCheckIn && (
                    <span className="text-[7px] font-bold tracking-tighter uppercase leading-none block -mt-0.5">
                      IN
                    </span>
                  )}
                  {isCheckOut && (
                    <span className="text-[7px] font-bold tracking-tighter uppercase leading-none block -mt-0.5">
                      OUT
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div id="booking-widget" className="w-full min-w-0 bg-white dark:bg-[#202020] p-3.5 sm:p-5 md:p-6 border border-[#E8E6E2] dark:border-[#383633] rounded-[12px] shadow-sm text-[#202020] dark:text-[#FCFBF8] space-y-4">
      {/* Calendar Grid */}
      <div className="space-y-4 w-full min-w-0">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-sans uppercase tracking-[0.15em] text-[#66635F] dark:text-[#BDB8B0] font-semibold truncate">
            {checkIn && !checkOut
              ? "Select check-out date"
              : checkIn && checkOut
              ? "Selected stay dates"
              : "Select check-in date"}
          </span>
          {checkIn && (
            <button
              type="button"
              onClick={clearDates}
              className="text-[10px] text-[#66635F] dark:text-[#BDB8B0] underline hover:text-[#202020] dark:hover:text-[#FCFBF8] uppercase tracking-wider flex-shrink-0 ml-2 cursor-pointer"
            >
              Clear dates
            </button>
          )}
        </div>

        <div className="bg-white dark:bg-[#171717] p-3 sm:p-5 md:p-6 rounded-[8px] border border-[#E8E6E2] dark:border-[#383633] w-full min-w-0">
          {/* Mobile Single Month View (< md) */}
          <div className="block md:hidden w-full min-w-0">
            {renderSingleMonth(month0Grid, true, true, true)}
          </div>

          {/* Desktop Multi-Month Horizontally Scrollable Calendar Container (md+) */}
          <div className="hidden md:block w-full min-w-0 overflow-x-auto">
            <div className="flex flex-row items-start gap-6 lg:gap-8 min-w-max pb-2">
              <div className="w-[290px] lg:w-[310px] xl:w-[330px] flex-shrink-0">
                {renderSingleMonth(month0Grid, true, false)}
              </div>
              <div className="w-[290px] lg:w-[310px] xl:w-[330px] flex-shrink-0 border-l border-[#E8E6E2] dark:border-[#383633] pl-6 lg:pl-8">
                {renderSingleMonth(month1Grid, false, false)}
              </div>
              <div className="w-[290px] lg:w-[310px] xl:w-[330px] flex-shrink-0 border-l border-[#E8E6E2] dark:border-[#383633] pl-6 lg:pl-8">
                {renderSingleMonth(month2Grid, false, true)}
              </div>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-[9px] sm:text-[10px] uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] pt-1">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-white border border-[#DAD7D1] dark:bg-[#171717]" />
            <span>Available</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#202020] dark:bg-[#FCFBF8]" />
            <span>Selected</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#F1F0ED] border border-[#DAD7D1]" />
            <span className="line-through">Unavailable</span>
          </div>
        </div>
      </div>

      {/* Date Range Strip */}
      <div className="grid grid-cols-3 gap-2 py-4 border-y border-[#E8E6E2] dark:border-[#383633] text-center">
        <div>
          <span className="text-[9px] uppercase tracking-widest text-[#66635F] dark:text-[#BDB8B0] font-semibold block">CHECK-IN</span>
          <span className="text-xs font-semibold text-[#202020] dark:text-[#FCFBF8] block truncate mt-0.5">
            {checkIn ? formatDateDisplay(checkIn) : "Select date"}
          </span>
        </div>
        <div className="border-x border-[#E8E6E2] dark:border-[#383633] px-1">
          <span className="text-[9px] uppercase tracking-widest text-[#66635F] dark:text-[#BDB8B0] font-semibold block">CHECK-OUT</span>
          <span className="text-xs font-semibold text-[#202020] dark:text-[#FCFBF8] block truncate mt-0.5">
            {checkOut ? formatDateDisplay(checkOut) : "Select date"}
          </span>
        </div>
        <div>
          <span className="text-[9px] uppercase tracking-widest text-[#66635F] dark:text-[#BDB8B0] font-semibold block">STAY</span>
          <span className="text-xs font-semibold text-[#202020] dark:text-[#FCFBF8] block mt-0.5">
            {nights > 0 ? `${nights} ${nights === 1 ? "night" : "nights"}` : "--"}
          </span>
        </div>
      </div>

      {/* Number of Guests Selector */}
      <div className="flex items-center justify-between p-4 sm:p-5 bg-[#FCFBF8] dark:bg-[#171717] border border-[#E8E6E2] dark:border-[#383633] rounded-[8px]">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#66635F] dark:text-[#BDB8B0] block">
            NUMBER OF GUESTS
          </span>
          <span className="text-xs text-[#8A8782] font-light block mt-0.5">
            Max occupancy: {villa.maxGuests || 4} guests
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setGuests((g) => Math.max(1, g - 1))}
            disabled={guests <= 1}
            aria-label="Decrease guests"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#DAD7D1] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] hover:bg-[#202020] hover:text-[#FFFFFF] dark:hover:bg-[#FCFBF8] dark:hover:text-[#202020] disabled:opacity-25 disabled:pointer-events-none flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
          >
            -
          </button>
          <span className="font-serif text-base sm:text-lg font-bold text-[#202020] dark:text-[#FCFBF8] w-6 text-center">
            {guests}
          </span>
          <button
            type="button"
            onClick={() => setGuests((g) => Math.min(villa.maxGuests || 4, g + 1))}
            disabled={guests >= (villa.maxGuests || 4)}
            aria-label="Increase guests"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#DAD7D1] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] hover:bg-[#202020] hover:text-[#FFFFFF] dark:hover:bg-[#FCFBF8] dark:hover:text-[#202020] disabled:opacity-25 disabled:pointer-events-none flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * 2-STEP LUXURY RESERVATION CARD COMPONENT
 */
export function VillaBookingCard() {
  const {
    villa,
    checkIn,
    checkOut,
    guests,
    currentStep,
    setCurrentStep,
    guestName,
    setGuestName,
    guestEmail,
    setGuestEmail,
    guestPhone,
    setGuestPhone,
    availabilityState,
    availabilityMessage,
    isSubmitting,
    isProcessingPayment,
    bookingError,
    setBookingError,
    confirmedBooking,
    handleSubmitBooking,
    handleInitiatePayment,
    handleResetBooking,
    formatDateDisplay,
    nights,
    totalPrice,
    serverPricing,
  } = useVillaBooking();

  const { customer } = useCustomerAuth();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!confirmedBooking || confirmedBooking.status !== "PENDING" || !confirmedBooking.paymentHoldExpiresAt) {
      return;
    }
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [confirmedBooking]);

  // CONFIRMATION VIEW
  if (confirmedBooking) {
    const isPendingApproval = confirmedBooking.status === "PENDING_APPROVAL";
    const isApproved = confirmedBooking.status === "APPROVED";
    const isPaidAndConfirmed =
      confirmedBooking.paymentStatus === "PAID" || confirmedBooking.status === "CONFIRMED";

    const holdExpiresMs = confirmedBooking.paymentHoldExpiresAt
      ? new Date(confirmedBooking.paymentHoldExpiresAt).getTime()
      : 0;

    const remainingMs = Math.max(0, holdExpiresMs - nowMs);
    const isHoldExpired = Boolean(
      !isPaidAndConfirmed &&
        (confirmedBooking.status === "APPROVED" || confirmedBooking.status === "PENDING") &&
        confirmedBooking.paymentHoldExpiresAt &&
        remainingMs <= 0
    );

    const remainingSecondsTotal = Math.floor(remainingMs / 1000);
    const remainingMinutes = Math.floor(remainingSecondsTotal / 60);
    const remainingSeconds = remainingSecondsTotal % 60;
    const formattedTimer = `${String(remainingMinutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;

    const advanceAmount = Math.round(confirmedBooking.totalAmount * 0.5);
    const balanceAmount = confirmedBooking.totalAmount - advanceAmount;

    return (
      <div className="bg-white dark:bg-[#202020] p-6 sm:p-8 rounded-[12px] border border-[#E8E6E2] dark:border-[#383633] shadow-lg space-y-6 animate-in fade-in duration-300 text-[#202020] dark:text-[#FCFBF8]">
        <div className="text-center space-y-3 pb-4 border-b border-[#E8E6E2] dark:border-[#383633]">
          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto border ${
              isPaidAndConfirmed
                ? "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/30"
                : isHoldExpired
                ? "bg-[#C94A4A]/10 text-[#C94A4A] border-[#C94A4A]/30"
                : isPendingApproval
                ? "bg-[#D9822B]/10 text-[#D9822B] border-[#D9822B]/30"
                : isApproved
                ? "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/30"
                : "bg-[#D9822B]/10 text-[#D9822B] border-[#D9822B]/30"
            }`}
          >
            {isPaidAndConfirmed ? (
              <svg className="w-7 h-7 text-[#3F7658]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
            ) : isHoldExpired ? (
              <svg className="w-7 h-7 text-[#C94A4A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-7 h-7 text-[#D9822B]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
          </div>

          <span
            className={`text-[10px] font-semibold uppercase tracking-[0.2em] block ${
              isPaidAndConfirmed
                ? "text-[#3F7658]"
                : isHoldExpired
                ? "text-[#C94A4A]"
                : isPendingApproval
                ? "text-[#D9822B]"
                : "text-[#3F7658]"
            }`}
          >
            {isPaidAndConfirmed
              ? "BOOKING CONFIRMED"
              : isHoldExpired
              ? "HOLD EXPIRED"
              : isPendingApproval
              ? "REQUEST SUBMITTED • AWAITING CONCIERGE APPROVAL"
              : isApproved
              ? "APPROVED • PAYMENT PENDING"
              : "RESERVATION PENDING"}
          </span>

          <h3 className="font-serif text-2xl font-bold text-[#202020] dark:text-[#FCFBF9]">
            {isPaidAndConfirmed
              ? "Your Stay is Confirmed!"
              : isHoldExpired
              ? "Payment Window Expired"
              : isPendingApproval
              ? "Booking Request Received"
              : isApproved
              ? "Reservation Approved!"
              : "Booking Request Pending Payment"}
          </h3>

          <p className="text-xs text-[#555555] dark:text-[#BDBDBD] font-normal leading-relaxed max-w-md mx-auto">
            {isPaidAndConfirmed
              ? `Your reservation at ${villa.name} has been verified and fully confirmed.`
              : isHoldExpired
              ? "Your temporary hold on these dates has expired. Please select your dates again."
              : isPendingApproval
              ? `Thank you. Your request for ${villa.name} has been submitted for concierge approval. We will notify you by email as soon as it is approved, and you may then secure your stay with a 50% advance deposit or full payment.`
              : isApproved
              ? "Your reservation request has been approved. Please select your payment option to finalize your stay."
              : "Your booking request is created. Complete payment to finalize your sanctuary reservation."}
          </p>

          {!isPaidAndConfirmed && !isHoldExpired && confirmedBooking.paymentHoldExpiresAt && isApproved && (
            <div className="pt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#D9822B]/10 border border-[#D9822B]/30 rounded-full text-xs font-semibold text-[#D9822B]">
                ⏳ Dates held for {formattedTimer}
              </span>
            </div>
          )}
        </div>

        {/* Inline Error Display */}
        {bookingError && (
          <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl text-xs text-[#C94A4A] font-medium animate-in fade-in duration-200">
            {bookingError}
          </div>
        )}

        <div className="bg-[#FCFBF9] dark:bg-[#171717] p-4 rounded-xl border border-[#E8E8E8] dark:border-[#383838] space-y-3 text-xs">
          <div className="flex justify-between items-center pb-2 border-b border-[#E8E8E8] dark:border-[#383838]">
            <span className="text-[#555555] dark:text-[#BDBDBD] text-[10px] font-semibold uppercase tracking-wider">Booking Reference</span>
            <span className="font-mono font-semibold text-[#202020] dark:text-[#FCFBF9] text-xs">
              #{(confirmedBooking._id || confirmedBooking.id || "").slice(-8).toUpperCase()}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-[#555555] dark:text-[#BDBDBD]">Residence</span>
            <span className="font-semibold text-[#202020] dark:text-[#FCFBF9]">{villa.name}</span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-[#555555] dark:text-[#BDBDBD]">Dates</span>
            <span className="font-medium text-[#202020] dark:text-[#FCFBF9]">
              {formatDateDisplay(confirmedBooking.checkIn?.split("T")[0])} &rarr; {formatDateDisplay(confirmedBooking.checkOut?.split("T")[0])}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-[#555555] dark:text-[#BDBDBD]">Guests</span>
            <span className="font-medium text-[#202020] dark:text-[#FCFBF9]">{confirmedBooking.guests} Guests</span>
          </div>

          <div className="flex justify-between items-center pt-2 border-t border-[#E8E8E8] dark:border-[#383838]">
            <span className="text-[#555555] dark:text-[#BDBDBD]">Total Quoted Price</span>
            <span className="font-sans text-base font-bold text-[#202020] dark:text-[#FCFBF9]">
              ₹{confirmedBooking.totalAmount?.toLocaleString("en-IN")}
            </span>
          </div>

          {/* 50% Advance Preview */}
          <div className="flex justify-between items-center text-[11px] text-[#555555] dark:text-[#BDBDBD] pt-1">
            <span>50% Advance Due Upon Approval</span>
            <span className="font-sans font-semibold text-[#3F7658]">
              ₹{advanceAmount.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="flex justify-between items-center text-[11px] text-[#555555] dark:text-[#BDBDBD]">
            <span>Remaining Balance Due Later</span>
            <span className="font-sans font-medium text-[#202020] dark:text-[#FCFBF9]">
              ₹{balanceAmount.toLocaleString("en-IN")}
            </span>
          </div>

          <div className="flex justify-between items-center pt-2 border-t border-[#E8E8E8] dark:border-[#383838]">
            <span className="text-[#555555] dark:text-[#BDBDBD] text-[10px]">Booking Status</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                isPaidAndConfirmed
                  ? "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/30"
                  : isHoldExpired
                  ? "bg-[#C94A4A]/10 text-[#C94A4A] border-[#C94A4A]/30"
                  : isPendingApproval
                  ? "bg-[#D9822B]/10 text-[#D9822B] border-[#D9822B]/30"
                  : "bg-[#3F7658]/10 text-[#3F7658] border-[#3F7658]/30"
              }`}
            >
              {confirmedBooking.status}
            </span>
          </div>
        </div>

        {/* CTA Actions */}
        {isPaidAndConfirmed ? (
          <div className="space-y-3 pt-2">
            <Link
              href={`/account/bookings/${confirmedBooking._id || confirmedBooking.id}`}
              className="w-full py-3.5 bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020] text-xs uppercase tracking-[0.2em] font-bold rounded-[6px] shadow-md transition-all flex items-center justify-center gap-2"
            >
              <span>VIEW FULL BOOKING CONFIRMATION</span>
              <span>&rarr;</span>
            </Link>
            <Link
              href="/account/bookings"
              className="w-full py-3 bg-white dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF8] border border-[#DAD7D1] dark:border-[#383633] hover:bg-[#F7F6F3] dark:hover:bg-[#2A2825] text-[10px] uppercase tracking-[0.2em] font-semibold rounded-[6px] transition-all flex items-center justify-center"
            >
              View All My Bookings
            </Link>
            <button
              type="button"
              onClick={handleResetBooking}
              className="w-full py-2.5 text-[#66635F] dark:text-[#BDB8B0] text-[10px] uppercase tracking-[0.18em] font-semibold hover:text-[#202020] dark:hover:text-[#FCFBF8] transition-all cursor-pointer"
            >
              Make Another Reservation
            </button>
          </div>
        ) : isPendingApproval ? (
          <div className="space-y-3 pt-2">
            <Link
              href={`/account/bookings/${confirmedBooking._id || confirmedBooking.id}`}
              className="w-full py-3.5 bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020] text-xs uppercase tracking-[0.2em] font-bold rounded-[6px] shadow-md transition-all flex items-center justify-center gap-2"
            >
              <span>VIEW IN MY BOOKINGS</span>
              <span>&rarr;</span>
            </Link>
            <Link
              href="/account/bookings"
              className="w-full py-3 bg-white dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF8] border border-[#DAD7D1] dark:border-[#383633] hover:bg-[#F7F6F3] dark:hover:bg-[#2A2825] text-[10px] uppercase tracking-[0.2em] font-semibold rounded-[6px] transition-all flex items-center justify-center"
            >
              View All My Reservations
            </Link>
            <button
              type="button"
              onClick={handleResetBooking}
              className="w-full py-2.5 text-[#66635F] dark:text-[#BDB8B0] text-[10px] uppercase tracking-[0.18em] font-semibold hover:text-[#202020] dark:hover:text-[#FCFBF8] transition-all cursor-pointer"
            >
              Make Another Reservation
            </button>
          </div>
        ) : isHoldExpired ? (
          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={handleResetBooking}
              className="w-full py-3.5 bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020] text-xs uppercase tracking-[0.2em] font-bold rounded-[6px] shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>SELECT DATES AGAIN</span>
            </button>
          </div>
        ) : isApproved ? (
          <div className="space-y-3 pt-2">
            <Link
              href={`/account/bookings/${confirmedBooking._id || confirmedBooking.id}`}
              className="w-full py-4 bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020] text-xs uppercase tracking-[0.2em] font-bold rounded-[6px] shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <span>PROCEED TO PAYMENT (50% ADVANCE OR FULL)</span>
              <span>&rarr;</span>
            </Link>
            <button
              type="button"
              onClick={handleResetBooking}
              className="w-full py-2.5 text-[#66635F] dark:text-[#BDB8B0] text-[10px] uppercase tracking-[0.18em] font-semibold hover:text-[#202020] dark:hover:text-[#FCFBF8] transition-all cursor-pointer"
            >
              Make Another Reservation
            </button>
          </div>
        ) : (
          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => handleInitiatePayment(confirmedBooking)}
              disabled={isProcessingPayment || isSubmitting}
              className="w-full py-4 bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020] text-xs uppercase tracking-[0.2em] font-bold rounded-[6px] shadow-lg disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessingPayment ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>VERIFYING PAYMENT...</span>
                </>
              ) : (
                `PAY NOW ₹${confirmedBooking.totalAmount?.toLocaleString("en-IN")}`
              )}
            </button>

            <button
              type="button"
              onClick={handleResetBooking}
              className="w-full py-3 bg-white dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF8] border border-[#DAD7D1] dark:border-[#383633] text-[10px] uppercase tracking-[0.2em] font-semibold rounded-[6px] hover:bg-[#F7F6F3] dark:hover:bg-[#2A2825] transition-all cursor-pointer"
            >
              Make Another Reservation
            </button>
          </div>
        )}
      </div>
    );
  }

  const isBookingReady = Boolean(
    checkIn &&
      checkOut &&
      nights > 0 &&
      availabilityState === "AVAILABLE" &&
      guests >= 1 &&
      guests <= (villa.maxGuests || 4)
  );

  return (
    <div className="bg-white dark:bg-[#202020] p-4 sm:p-5.5 rounded-[12px] border border-[#E8E6E2] dark:border-[#383633] shadow-sm space-y-5 text-[#202020] dark:text-[#FCFBF8]">
      {/* Stepper Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[#E8E6E2] dark:border-[#383633] text-xs font-semibold uppercase tracking-[0.2em]">
        {/* Step 01 */}
        <button
          type="button"
          onClick={() => currentStep === 2 && setCurrentStep(1)}
          className={`flex items-center gap-2 transition-colors ${
            currentStep === 1
              ? "text-[#202020] dark:text-[#FCFBF8] font-bold"
              : "text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] dark:hover:text-[#FCFBF8] cursor-pointer"
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center border transition-all ${
              currentStep === 1
                ? "border-[#202020] bg-[#202020] text-white dark:border-[#FCFBF8] dark:bg-[#FCFBF8] dark:text-[#202020] font-bold"
                : checkIn && checkOut
                ? "border-[#3F6B52] bg-[#3F6B52]/10 text-[#3F6B52] font-bold"
                : "border-[#E8E6E2] dark:border-[#383633] text-[#8A8782]"
            }`}
          >
            {checkIn && checkOut && currentStep === 2 ? "✓" : "01"}
          </span>
          <span>DATES</span>
        </button>

        <span className="text-[#E8E6E2] dark:text-[#383633]">—</span>

        {/* Step 02 */}
        <div
          className={`flex items-center gap-2 transition-colors ${
            currentStep === 2
              ? "text-[#202020] dark:text-[#FCFBF8] font-bold"
              : "text-[#8A8782]"
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center border transition-all ${
              currentStep === 2
                ? "border-[#202020] bg-[#202020] text-white dark:border-[#FCFBF8] dark:bg-[#FCFBF8] dark:text-[#202020] font-bold"
                : "border-[#E8E6E2] dark:border-[#383633] text-[#8A8782]"
            }`}
          >
            02
          </span>
          <span>DETAILS</span>
        </div>
      </div>

      {/* STEP 1 VIEW */}
      {currentStep === 1 && (
        <div className="space-y-4 sm:space-y-5 animate-in fade-in duration-200">
          {/* Pricing Header */}
          <div className="space-y-1">
            <span className="text-[9px] uppercase tracking-widest text-[#66635F] dark:text-[#BDB8B0] font-semibold block">
              {nights > 0 ? "ESTIMATED TOTAL" : "STARTING FROM"}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="font-sans text-3xl font-bold text-[#202020] dark:text-[#FCFBF8] tracking-tight">
                ₹{(nights > 0 ? totalPrice : villa.pricePerNight).toLocaleString("en-IN")}
              </span>
              <span className="font-sans text-xs text-[#66635F] dark:text-[#BDB8B0] font-normal">
                {nights > 0 ? `for ${nights} ${nights === 1 ? "night" : "nights"}` : "/ night"}
              </span>
            </div>
          </div>

          {/* Selected Dates Display */}
          <div className="p-3.5 bg-[#FCFBF8] dark:bg-[#171717] rounded-[8px] border border-[#E8E6E2] dark:border-[#383633] grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[9px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] block">
                CHECK-IN
              </span>
              <span className="font-medium text-[#202020] dark:text-[#FCFBF8] block mt-0.5 truncate">
                {checkIn ? formatDateDisplay(checkIn) : "Select date"}
              </span>
            </div>
            <div className="border-l border-[#E8E6E2] dark:border-[#383633] pl-3">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] block">
                CHECK-OUT
              </span>
              <span className="font-medium text-[#202020] dark:text-[#FCFBF8] block mt-0.5 truncate">
                {checkOut ? formatDateDisplay(checkOut) : "Select date"}
              </span>
            </div>
          </div>

          {/* Availability Status Message */}
          {checkIn && checkOut && availabilityState !== "IDLE" && (
            <div className="text-center py-1">
              {availabilityState === "LOADING" && (
                <span className="text-xs text-[#66635F] dark:text-[#BDB8B0] font-medium animate-pulse">
                  Checking availability...
                </span>
              )}
              {availabilityState === "AVAILABLE" && (
                <span className="text-xs font-semibold text-[#3F6B52] bg-[#3F6B52]/10 px-3 py-1 rounded-full border border-[#3F6B52]/30 inline-block">
                  ✓ AVAILABLE FOR YOUR DATES
                </span>
              )}
              {availabilityState === "UNAVAILABLE" && (
                <span className="text-xs font-semibold text-[#B84A4A] bg-[#B84A4A]/10 px-3 py-1 rounded-full border border-[#B84A4A]/30 inline-block">
                  {availabilityMessage || "THESE DATES ARE NOT AVAILABLE"}
                </span>
              )}
              {availabilityState === "ERROR" && (
                <span className="text-xs font-semibold text-[#B84A4A] bg-[#B84A4A]/10 px-3 py-1 rounded-full border border-[#B84A4A]/30 inline-block">
                  {availabilityMessage}
                </span>
              )}
            </div>
          )}

          {/* Price Summary Breakdown */}
          {checkIn && checkOut && nights > 0 && (
            <div className="space-y-2.5 pt-1 text-xs border-t border-[#E8E6E2] dark:border-[#383633]">
              <div className="flex justify-between text-[#66635F] dark:text-[#BDB8B0] font-light">
                <span>
                  {serverPricing?.pricePerNight
                    ? `₹${Math.round(serverPricing.pricePerNight).toLocaleString("en-IN")} (avg) × ${nights} ${nights === 1 ? "night" : "nights"}`
                    : `₹${villa.pricePerNight.toLocaleString("en-IN")} × ${nights} ${nights === 1 ? "night" : "nights"}`}
                </span>
                <span className="text-[#202020] dark:text-[#FCFBF8] font-medium">
                  ₹{totalPrice.toLocaleString("en-IN")}
                </span>
              </div>

              {serverPricing?.nightlyRates && serverPricing.nightlyRates.length > 0 && (
                <div className="p-2.5 bg-[#F9F8F6] dark:bg-[#1C1C1C] rounded-[6px] border border-[#E8E6E2] dark:border-[#383633] space-y-1.5 text-[11px]">
                  <span className="text-[9px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] block">
                    Night-by-Night Rate Breakdown
                  </span>
                  <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                    {serverPricing.nightlyRates.map((nr) => (
                      <div key={nr.date} className="flex justify-between items-center text-[#555555] dark:text-[#BDB8B0]">
                        <span className="flex items-center gap-1.5">
                          <span>{formatDateDisplay(nr.date)}</span>
                          {nr.ruleType && (
                            <span className="text-[8px] px-1.5 py-0.2 rounded bg-[#D9822B]/10 text-[#D9822B] font-semibold uppercase tracking-wider">
                              {nr.ruleType.replace("_", " ")}
                            </span>
                          )}
                        </span>
                        <span className="font-mono font-medium text-[#202020] dark:text-[#FCFBF8]">
                          ₹{nr.price.toLocaleString("en-IN")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-between font-bold text-[#202020] dark:text-[#FCFBF8] pt-2 border-t border-[#E8E6E2] dark:border-[#383633] text-sm">
                <span>Total Quoted</span>
                <span className="text-[#202020] dark:text-[#FCFBF8]">
                  ₹{totalPrice.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="p-2 bg-[#3F7658]/5 border border-[#3F7658]/20 rounded-[6px] flex items-center justify-between text-[11px]">
                <span className="text-[#3F7658] font-medium">50% Advance Option Upon Approval</span>
                <span className="font-bold text-[#3F7658]">
                  ₹{Math.round(totalPrice * 0.5).toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          )}

          {/* Step 1 Dynamic CTA */}
          <button
            type="button"
            onClick={() => {
              if (isBookingReady) {
                setCurrentStep(2);
                setBookingError(null);
              } else if (!checkIn || !checkOut) {
                const el = document.getElementById("select-dates");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }
            }}
            disabled={
              Boolean(checkIn && checkOut) &&
              (nights <= 0 || availabilityState === "UNAVAILABLE" || availabilityState === "LOADING")
            }
            className={`w-full py-4 text-xs uppercase tracking-[0.2em] font-bold rounded-[6px] shadow-sm transition-all duration-200 cursor-pointer ${
              isBookingReady
                ? "hidden lg:flex items-center justify-center bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020]"
                : "flex items-center justify-center bg-[#F7F6F3] dark:bg-[#171717] text-[#66635F] dark:text-[#BDB8B0] border border-[#DAD7D1] dark:border-[#383633] opacity-80"
            }`}
          >
            {isBookingReady ? "REQUEST TO BOOK" : "SELECT DATES & RESERVE"}
          </button>
        </div>
      )}

      {/* STEP 2 VIEW */}
      {currentStep === 2 && (
        <form onSubmit={handleSubmitBooking} className="space-y-6 animate-in fade-in duration-200">
          {/* YOUR STAY Box */}
          <div className="p-4 bg-[#FCFBF8] dark:bg-[#171717] rounded-[8px] border border-[#E8E6E2] dark:border-[#383633] space-y-3">
            <div className="flex items-center justify-between border-b border-[#E8E6E2] dark:border-[#383633] pb-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#202020] dark:text-[#FCFBF8]">
                YOUR STAY
              </span>
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Edit dates</span>
                <span>&rarr;</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-[9px] uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] block">
                  Check-in
                </span>
                <span className="font-semibold text-[#202020] dark:text-[#FCFBF8] mt-0.5 block truncate">
                  {formatDateDisplay(checkIn)}
                </span>
              </div>
              <div className="border-x border-[#E8E6E2] dark:border-[#383633] px-2">
                <span className="text-[9px] uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] block">
                  Check-out
                </span>
                <span className="font-semibold text-[#202020] dark:text-[#FCFBF8] mt-0.5 block truncate">
                  {formatDateDisplay(checkOut)}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] block">
                  Guests
                </span>
                <span className="font-semibold text-[#202020] dark:text-[#FCFBF8] mt-0.5 block">
                  {guests} {guests === 1 ? "Guest" : "Guests"}
                </span>
              </div>
            </div>
          </div>

          {/* GUEST DETAILS Inputs */}
          <div className="space-y-3 pt-1">
            {!customer && (
              <div className="p-3 bg-[#FCFBF8] dark:bg-[#171717] border border-[#E8E6E2] dark:border-[#383633] rounded-[8px] text-xs flex items-center justify-between">
                <span className="text-[#66635F] dark:text-[#BDB8B0]">
                  Already have an account?
                </span>
                <Link
                  href="/login"
                  className="font-bold underline text-[#202020] dark:text-[#FCFBF8] uppercase tracking-wider text-[10px]"
                >
                  Sign In &rarr;
                </Link>
              </div>
            )}

            <span className="text-[10px] uppercase font-bold tracking-widest text-[#202020] dark:text-[#FCFBF8] block">
              GUEST DETAILS
            </span>

            <div>
              <label
                htmlFor="guestName"
                className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0] block mb-1"
              >
                Full Name *
              </label>
              <input
                id="guestName"
                type="text"
                required
                value={guestName}
                onChange={(e) => {
                  setGuestName(e.target.value);
                  if (bookingError) setBookingError(null);
                }}
                placeholder="Enter your full name"
                className="w-full px-3.5 py-2.5 bg-white dark:bg-[#171717] border border-[#DCDCDC] dark:border-[#383838] rounded-xl text-xs text-[#202020] dark:text-[#FCFBF9] placeholder-[#888888] focus:outline-none focus:border-[#EFA1AA] focus:ring-1 focus:ring-[#EFA1AA]/30 dark:focus:border-[#EFA1AA] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="guestEmail"
                className="text-[10px] uppercase font-semibold text-[#555555] dark:text-[#BDBDBD] block mb-1"
              >
                Email Address *
              </label>
              <input
                id="guestEmail"
                type="email"
                required
                value={guestEmail}
                onChange={(e) => {
                  setGuestEmail(e.target.value);
                  if (bookingError) setBookingError(null);
                }}
                placeholder="Enter your email"
                className="w-full px-3.5 py-2.5 bg-white dark:bg-[#171717] border border-[#DCDCDC] dark:border-[#383838] rounded-xl text-xs text-[#202020] dark:text-[#FCFBF9] placeholder-[#888888] focus:outline-none focus:border-[#EFA1AA] focus:ring-1 focus:ring-[#EFA1AA]/30 dark:focus:border-[#EFA1AA] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="guestPhone"
                className="text-[10px] uppercase font-semibold text-[#555555] dark:text-[#BDBDBD] block mb-1"
              >
                Phone Number *
              </label>
              <input
                id="guestPhone"
                type="tel"
                required
                value={guestPhone}
                onChange={(e) => {
                  setGuestPhone(e.target.value);
                  if (bookingError) setBookingError(null);
                }}
                placeholder="+91 XXXXX XXXXX"
                className="w-full px-3.5 py-2.5 bg-white dark:bg-[#171717] border border-[#DCDCDC] dark:border-[#383838] rounded-xl text-xs text-[#202020] dark:text-[#FCFBF9] placeholder-[#888888] focus:outline-none focus:border-[#EFA1AA] focus:ring-1 focus:ring-[#EFA1AA]/30 dark:focus:border-[#EFA1AA] transition-colors"
              />
            </div>
          </div>

          {/* PRICE SUMMARY Box */}
          <div className="p-4 bg-[#FCFBF9] dark:bg-[#171717] rounded-xl border border-[#E8E8E8] dark:border-[#383838] space-y-2.5 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#202020] dark:text-[#FCFBF9] block border-b border-[#E8E8E8] dark:border-[#383838] pb-2">
              PRICE BREAKDOWN &amp; TERMS
            </span>

            <div className="flex justify-between text-[#66635F] dark:text-[#BDB8B0] font-light pt-1">
              <span>
                {serverPricing?.pricePerNight
                  ? `₹${Math.round(serverPricing.pricePerNight).toLocaleString("en-IN")} (avg) × ${nights} ${nights === 1 ? "night" : "nights"}`
                  : `₹${villa.pricePerNight.toLocaleString("en-IN")} × ${nights} ${nights === 1 ? "night" : "nights"}`}
              </span>
              <span className="text-[#202020] dark:text-[#FCFBF8] font-medium">
                ₹{totalPrice.toLocaleString("en-IN")}
              </span>
            </div>

            {serverPricing?.nightlyRates && serverPricing.nightlyRates.length > 0 && (
              <div className="p-2.5 bg-[#F9F8F6] dark:bg-[#1C1C1C] rounded-[6px] border border-[#E8E6E2] dark:border-[#383633] space-y-1.5 text-[11px]">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] block">
                  Nightly Rate Schedule
                </span>
                <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                  {serverPricing.nightlyRates.map((nr) => (
                    <div key={nr.date} className="flex justify-between items-center text-[#555555] dark:text-[#BDB8B0]">
                      <span className="flex items-center gap-1.5">
                        <span>{formatDateDisplay(nr.date)}</span>
                        {nr.ruleType && (
                          <span className="text-[8px] px-1.5 py-0.2 rounded bg-[#D9822B]/10 text-[#D9822B] font-semibold uppercase tracking-wider">
                            {nr.ruleType.replace("_", " ")}
                          </span>
                        )}
                      </span>
                      <span className="font-mono font-medium text-[#202020] dark:text-[#FCFBF8]">
                        ₹{nr.price.toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-between font-bold text-[#202020] dark:text-[#FCFBF8] pt-2 border-t border-[#E8E6E2] dark:border-[#383633] text-sm">
              <span>Total Quoted Amount</span>
              <span className="text-[#202020] dark:text-[#FCFBF8]">₹{totalPrice.toLocaleString("en-IN")}</span>
            </div>

            <div className="space-y-1 pt-1 border-t border-[#E8E8E8] dark:border-[#383838] text-[11px]">
              <div className="flex justify-between text-[#3F7658] font-medium">
                <span>50% Advance Option Upon Approval</span>
                <span className="font-bold">₹{Math.round(totalPrice * 0.5).toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-[#66635F] dark:text-[#BDB8B0]">
                <span>Remaining Balance Option</span>
                <span>₹{(totalPrice - Math.round(totalPrice * 0.5)).toLocaleString("en-IN")}</span>
              </div>
            </div>

            <p className="text-[10px] text-[#888888] dark:text-[#AAAAAA] leading-relaxed pt-1 italic">
              ✦ No payment is charged right now. Your request will be reviewed by our concierge. Once approved, you can lock in your stay with a 50% advance or pay in full.
            </p>
          </div>

          {/* Inline Error Display */}
          {bookingError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-[6px] text-xs text-[#B84A4A] font-medium animate-in fade-in duration-200">
              {bookingError}
            </div>
          )}

          {/* Step 2 CTA */}
          <button
            id="step2-submit-btn"
            type="submit"
            disabled={isSubmitting || isProcessingPayment}
            className="hidden lg:flex w-full py-4 bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020] text-xs uppercase tracking-[0.2em] font-bold rounded-[6px] shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting || isProcessingPayment ? (
              <>
                <svg className="animate-spin h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>SUBMITTING REQUEST...</span>
              </>
            ) : (
              "SUBMIT BOOKING REQUEST"
            )}
          </button>
        </form>
      )}
    </div>
  );
}

/**
 * STICKY BOTTOM MOBILE CTA (Visible only on < lg screens)
 */
export function MobileStickyBookingBar() {
  const {
    villa,
    checkIn,
    checkOut,
    nights,
    totalPrice,
    guests,
    availabilityState,
    availabilityMessage,
    currentStep,
    setCurrentStep,
    setBookingError,
    confirmedBooking,
  } = useVillaBooking();

  if (confirmedBooking) return null;

  const isValidDates = Boolean(checkIn && checkOut && nights > 0);
  const isAvailable = availabilityState === "AVAILABLE";
  const isValidGuests = guests >= 1 && guests <= (villa.maxGuests || 4);
  const isBookingReady = isValidDates && isAvailable && isValidGuests;

  const handleCtaClick = () => {
    if (isBookingReady) {
      if (currentStep === 1) {
        setCurrentStep(2);
        setBookingError(null);
        const target =
          document.getElementById("guestName") ||
          document.getElementById("mobile-booking-card");
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          const inputEl = document.getElementById("guestName");
          if (inputEl) inputEl.focus();
        }
      } else {
        const submitBtn = document.getElementById("step2-submit-btn");
        if (submitBtn) {
          submitBtn.click();
        }
      }
    } else {
      const el = document.getElementById("select-dates");
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  return (
    <div
      className="lg:hidden fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] left-0 right-0 z-40 bg-white/98 dark:bg-[#202020]/98 border-t border-[#E8E6E2] dark:border-[#383633] px-4 py-2.5 sm:px-6 shadow-[0_-4px_20px_rgba(32,32,32,0.08)] backdrop-blur-md transition-all duration-300"
    >
      <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
        {/* Left Side: Price & Night Calculation */}
        <div className="min-w-0 flex-1">
          {isBookingReady ? (
            <div className="space-y-0.5">
              <div className="flex items-baseline gap-1">
                <span className="font-sans text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#FCFBF8]">
                  ₹{totalPrice.toLocaleString("en-IN")}
                </span>
                <span className="text-[10px] text-[#66635F] dark:text-[#BDB8B0] font-light">total</span>
              </div>
              <span className="text-[11px] font-medium text-[#66635F] dark:text-[#BDB8B0] tracking-wider block">
                {nights} {nights === 1 ? "night" : "nights"} • {guests} {guests === 1 ? "guest" : "guests"}
              </span>
            </div>
          ) : isValidDates && availabilityState === "LOADING" ? (
            <div className="space-y-0.5">
              <div className="flex items-baseline gap-1">
                <span className="font-sans text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                  ₹{totalPrice.toLocaleString("en-IN")}
                </span>
              </div>
              <span className="text-[10px] text-[#66635F] dark:text-[#BDB8B0] font-medium animate-pulse block">
                Checking availability...
              </span>
            </div>
          ) : isValidDates && availabilityState === "UNAVAILABLE" ? (
            <div className="space-y-0.5">
              <span className="font-sans text-base font-bold text-[#8A8782] line-through">
                ₹{totalPrice.toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] text-[#B84A4A] font-semibold block truncate">
                {availabilityMessage || "Dates unavailable"}
              </span>
            </div>
          ) : isValidDates && availabilityState === "ERROR" ? (
            <div className="space-y-0.5">
              <span className="font-sans text-base font-bold text-[#202020] dark:text-[#FCFBF8]">
                ₹{totalPrice.toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] text-[#B84A4A] font-semibold block">
                {availabilityMessage || "Unavailable"}
              </span>
            </div>
          ) : (
            <div>
              <span className="text-[9px] text-[#66635F] dark:text-[#BDB8B0] uppercase tracking-widest block font-medium">
                Starting from
              </span>
              <div className="flex items-baseline gap-1">
                <span className="font-sans text-xl font-bold text-[#202020] dark:text-[#FCFBF8]">
                  ₹{villa.pricePerNight.toLocaleString("en-IN")}
                </span>
                <span className="font-sans text-[10px] text-[#66635F] dark:text-[#BDB8B0] font-normal">/ night</span>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: CTA Button */}
        <button
          type="button"
          onClick={handleCtaClick}
          disabled={
            isValidDates &&
            (availabilityState === "LOADING" ||
              availabilityState === "UNAVAILABLE" ||
              availabilityState === "ERROR")
          }
          className={`px-6 py-3.5 text-xs uppercase tracking-[0.2em] font-bold rounded-[6px] shadow-sm transition-all flex-shrink-0 flex items-center justify-center cursor-pointer ${
            isBookingReady
              ? "bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020] active:scale-[0.98]"
              : isValidDates && (availabilityState === "UNAVAILABLE" || availabilityState === "ERROR")
              ? "bg-[#F7F6F3] dark:bg-[#171717] text-[#8A8782] border border-[#DAD7D1] dark:border-[#383633] opacity-60 cursor-not-allowed"
              : isValidDates && availabilityState === "LOADING"
              ? "bg-[#F7F6F3] dark:bg-[#171717] text-[#66635F] dark:text-[#BDB8B0] border border-[#DAD7D1] dark:border-[#383633] opacity-70 cursor-wait"
              : "bg-[#202020] hover:bg-[#171717] text-[#FFFFFF] dark:bg-[#FCFBF8] dark:hover:bg-[#E8E6E2] dark:text-[#202020] active:scale-[0.98]"
          }`}
        >
          {isBookingReady
            ? currentStep === 2
              ? "SUBMIT REQUEST"
              : "REQUEST TO BOOK"
            : isValidDates && availabilityState === "LOADING"
            ? "CHECKING..."
            : isValidDates && (availabilityState === "UNAVAILABLE" || availabilityState === "ERROR")
            ? "UNAVAILABLE"
            : "SELECT DATES"}
        </button>
      </div>
    </div>
  );
}

/**
 * Main Composite Booking Widget wrapper
 */
export function VillaBookingWidget({ villa }: { villa: Villa }) {
  return (
    <VillaBookingProvider villa={villa}>
      <div className="w-full space-y-8">
        <VillaCalendar />
        <div id="mobile-booking-card" className="lg:hidden scroll-mt-24">
          <VillaBookingCard />
        </div>
      </div>
      <MobileStickyBookingBar />
    </VillaBookingProvider>
  );
}
