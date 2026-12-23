"use client";

import React, { useState } from "react";
import Image from "next/image";
import { formatCurrency } from "@/lib/utils/pricing";
import {
  Search,
  Eye,
  X,
  BookOpenCheck,
  Plus,
  AlertTriangle,
  MapPin,
  CheckCircle2,
  XCircle,
  Clock,
  CreditCard,
  DollarSign,
  History,
  ShieldAlert,
} from "lucide-react";
import { getVillaAddress } from "@/lib/utils/villa-location";

export interface StatusHistoryItem {
  status: string;
  changedAt: string;
  changedBy?: string;
  reason?: string;
}

export interface PaymentItem {
  paymentType: "ADVANCE" | "FULL" | "BALANCE" | string;
  amount: number;
  amountInPaise?: number;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  status: string;
  paidAt: string;
}

export interface NightlyRateItem {
  date: string;
  price: number;
  ruleType?: string;
  ruleName?: string;
}

export interface SerializedBooking {
  _id: string;
  villaId: string;
  villaName: string;
  villaSlug: string;
  villaLocation?: string | unknown;
  villaImage?: string;
  pricePerNight?: number;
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
  nightlyRates?: NightlyRateItem[];
  source: string;
  status:
    | "PENDING_APPROVAL"
    | "APPROVED"
    | "REJECTED"
    | "PENDING"
    | "CONFIRMED"
    | "CANCELLED"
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
  rejectionReason?: string;
  adminApproval?: {
    approvedAt?: string;
    approvedBy?: string;
    rejectedAt?: string;
    rejectedBy?: string;
    rejectionReason?: string;
  };
  statusHistory?: StatusHistoryItem[];
  payments?: PaymentItem[];
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentHoldExpiresAt?: string;
  externalBookingId?: string;
  notes?: string;
  createdAt: string;
}

export interface VillaOption {
  id: string;
  name: string;
  slug: string;
  maxGuests: number;
  pricePerNight: number;
  location?: string;
}

interface AdminBookingsManagementClientProps {
  initialBookings: SerializedBooking[];
  villas: VillaOption[];
}

export function AdminBookingsManagementClient({
  initialBookings,
  villas = [],
}: AdminBookingsManagementClientProps) {
  const [bookings, setBookings] = useState<SerializedBooking[]>(initialBookings);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [paymentFilter, setPaymentFilter] = useState<string>("ALL");
  const [villaFilter, setVillaFilter] = useState<string>("ALL");

  // Detail Modal State
  const [selectedBooking, setSelectedBooking] = useState<SerializedBooking | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [notesDraft, setNotesDraft] = useState("");

  // Cancel Confirmation Dialog
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // Approval / Rejection Action State
  const [approvingBookingId, setApprovingBookingId] = useState<string | null>(null);
  const [rejectingBooking, setRejectingBooking] = useState<SerializedBooking | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  // Manual Booking Modal State
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualVillaId, setManualVillaId] = useState(villas.length > 0 ? villas[0].id : "");
  const [manualCheckIn, setManualCheckIn] = useState("");
  const [manualCheckOut, setManualCheckOut] = useState("");
  const [manualGuests, setManualGuests] = useState(2);
  const [manualGuestName, setManualGuestName] = useState("");
  const [manualGuestEmail, setManualGuestEmail] = useState("");
  const [manualGuestPhone, setManualGuestPhone] = useState("");
  const [manualSource, setManualSource] = useState("ADMIN");
  const [manualPaymentStatus, setManualPaymentStatus] = useState<"PAID" | "UNPAID">("PAID");
  const [manualNotes, setManualNotes] = useState("");
  const [manualError, setManualError] = useState("");
  const [submittingManual, setSubmittingManual] = useState(false);

  const selectedVilla = villas.find((v) => v.id === manualVillaId);

  // Refetch bookings from server API
  const refreshBookings = async () => {
    try {
      const res = await fetch("/api/admin/bookings");
      const data = await res.json();
      if (res.ok && data.success) {
        setBookings(data.data || []);
      }
    } catch (err) {
      console.error("Failed to refresh bookings:", err);
    }
  };

  // Pending Approvals Queue
  const pendingRequests = bookings.filter((b) => b.status === "PENDING_APPROVAL");

  const filteredBookings = bookings.filter((booking) => {
    const matchesSearch =
      (booking.guestName || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (booking.guestEmail || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (booking.guestPhone || "").includes(searchQuery) ||
      (booking.villaName || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (booking._id || "").toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "ALL" || booking.status === statusFilter;

    const matchesPayment =
      paymentFilter === "ALL" || booking.paymentStatus === paymentFilter;

    const matchesVilla =
      villaFilter === "ALL" || (booking.villaName || "") === villaFilter;

    return matchesSearch && matchesStatus && matchesPayment && matchesVilla;
  });

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING_APPROVAL":
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#D9822B]/15 text-[#B26417] dark:text-[#D9822B] border border-[#D9822B]/35 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>PENDING APPROVAL</span>
          </span>
        );
      case "APPROVED":
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#3F7658]/15 text-[#2E5841] dark:text-[#529E74] border border-[#3F7658]/35 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>APPROVED (HOLD)</span>
          </span>
        );
      case "CONFIRMED":
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#3F7658]/20 text-[#3F7658] dark:text-[#529E74] border border-[#3F7658]/40">
            CONFIRMED
          </span>
        );
      case "REJECTED":
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#C94A4A]/15 text-[#C94A4A] border border-[#C94A4A]/35 flex items-center gap-1">
            <XCircle className="w-3 h-3" />
            <span>REJECTED</span>
          </span>
        );
      case "EXPIRED":
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#8A8782]/15 text-[#66635F] dark:text-[#BDB8B0] border border-[#DAD7D1] dark:border-[#383633]">
            EXPIRED
          </span>
        );
      case "CANCELLED":
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#C94A4A]/15 text-[#C94A4A] border border-[#C94A4A]/35">
            CANCELLED
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#8A8782]/10 text-[#66635F] border border-[#DAD7D1]">
            {status}
          </span>
        );
    }
  };

  const renderPaymentBadge = (paymentStatus: string, remainingAmount?: number) => {
    switch (paymentStatus) {
      case "PAID":
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#3F7658]/15 text-[#2E5841] dark:text-[#529E74] border border-[#3F7658]/35">
            PAID (FULL)
          </span>
        );
      case "PARTIALLY_PAID":
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#EFA1AA]/20 text-[#A84A5B] dark:text-[#EFA1AA] border border-[#EFA1AA]/40 flex items-center gap-1">
            <span>50% ADVANCE PAID</span>
          </span>
        );
      case "UNPAID":
      case "PENDING":
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#D9822B]/15 text-[#B26417] dark:text-[#D9822B] border border-[#D9822B]/35">
            UNPAID
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider bg-[#8A8782]/10 text-[#66635F] border border-[#DAD7D1]">
            {paymentStatus}
          </span>
        );
    }
  };

  // Submit Admin Approval
  const handleApproveBooking = async (bookingId: string) => {
    setApprovingBookingId(bookingId);
    setActionError("");
    setActionSuccess("");

    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}/approve`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to approve booking request.");
      }

      setActionSuccess("Booking request approved! Customer notified with 24-hour payment hold.");
      await refreshBookings();
      if (selectedBooking && selectedBooking._id === bookingId) {
        setSelectedBooking(data.data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error approving booking";
      setActionError(msg);
    } finally {
      setApprovingBookingId(null);
    }
  };

  // Submit Admin Rejection
  const handleConfirmRejection = async () => {
    if (!rejectingBooking) return;
    setActionError("");
    setActionSuccess("");
    setIsUpdatingStatus(true);

    try {
      const res = await fetch(`/api/admin/bookings/${rejectingBooking._id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rejectionReason: rejectionReasonText.trim() || "Dates cannot be accommodated.",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to reject booking request.");
      }

      setActionSuccess("Booking request rejected and dates released successfully.");
      setRejectingBooking(null);
      setRejectionReasonText("");
      await refreshBookings();
      if (selectedBooking && selectedBooking._id === rejectingBooking._id) {
        setSelectedBooking(data.data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error rejecting booking";
      setActionError(msg);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Submit Manual Booking Creation
  const handleManualBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError("");

    if (!manualVillaId) {
      setManualError("Please select a villa residence.");
      return;
    }

    if (!manualCheckIn || !manualCheckOut) {
      setManualError("Check-in and check-out dates are required.");
      return;
    }

    if (manualCheckOut <= manualCheckIn) {
      setManualError("Check-out date must be after check-in date.");
      return;
    }

    if (!manualGuestName.trim() || !manualGuestEmail.trim() || !manualGuestPhone.trim()) {
      setManualError("Guest name, email, and phone number are required.");
      return;
    }

    setSubmittingManual(true);

    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          villaId: manualVillaId,
          checkIn: manualCheckIn,
          checkOut: manualCheckOut,
          guests: manualGuests,
          guestName: manualGuestName.trim(),
          guestEmail: manualGuestEmail.trim(),
          guestPhone: manualGuestPhone.trim(),
          source: manualSource,
          paymentStatus: manualPaymentStatus,
          notes: manualNotes.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create manual booking.");
      }

      setIsManualModalOpen(false);
      setManualCheckIn("");
      setManualCheckOut("");
      setManualGuestName("");
      setManualGuestEmail("");
      setManualGuestPhone("");
      setManualNotes("");
      await refreshBookings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error creating booking";
      setManualError(msg);
    } finally {
      setSubmittingManual(false);
    }
  };

  // Handle Admin Booking Cancellation
  const handleCancelBooking = async () => {
    if (!selectedBooking) return;
    setIsUpdatingStatus(true);

    try {
      const res = await fetch(`/api/admin/bookings/${selectedBooking._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "CANCELLED",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || "Failed to cancel booking.");
        return;
      }

      setShowCancelConfirm(false);
      setSelectedBooking(null);
      await refreshBookings();
    } catch {
      alert("Network error cancelling booking.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Handle Admin Notes Update
  const handleSaveNotes = async () => {
    if (!selectedBooking) return;
    setIsUpdatingStatus(true);

    try {
      const res = await fetch(`/api/admin/bookings/${selectedBooking._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: notesDraft.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedBooking((prev) => (prev ? { ...prev, notes: notesDraft.trim() } : prev));
        await refreshBookings();
      }
    } catch {
      alert("Failed to save notes.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Alert Banners */}
      {actionError && (
        <div className="p-3.5 rounded-xl bg-[#C94A4A]/10 border border-[#C94A4A]/30 text-[#C94A4A] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError("")} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-[#3F7658]/10 border border-[#3F7658]/30 text-[#3F7658] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess("")} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ================= 1. PENDING APPROVALS QUEUE SECTION ================= */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#E8E8E8] dark:border-[#383633] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-[#D9822B]/15 text-[#D9822B]">
              <Clock className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-serif text-base sm:text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                Booking Approval Queue
              </h2>
              <p className="text-[11px] text-[#66635F] dark:text-[#BDB8B0]">
                Customer booking requests requiring administrator review and availability sign-off.
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
              pendingRequests.length > 0
                ? "bg-[#D9822B]/20 text-[#B26417] dark:text-[#D9822B] border border-[#D9822B]/40"
                : "bg-[#3F7658]/10 text-[#3F7658] border border-[#3F7658]/30"
            }`}
          >
            {pendingRequests.length} Pending Request{pendingRequests.length === 1 ? "" : "s"}
          </span>
        </div>

        {pendingRequests.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#66635F] dark:text-[#BDB8B0]">
            <CheckCircle2 className="w-6 h-6 text-[#3F7658] mx-auto mb-1.5 opacity-80" />
            <span>No pending requests. All customer requests have been processed.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
            {pendingRequests.map((req) => (
              <div
                key={req._id}
                className="p-4 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-[#66635F] dark:text-[#BDB8B0]">
                    #{req._id.slice(-8).toUpperCase()}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-[#D9822B]/20 text-[#B26417] dark:text-[#D9822B]">
                    Awaiting Sign-off
                  </span>
                </div>

                <div>
                  <h3 className="font-serif text-base font-bold text-[#202020] dark:text-[#FCFBF8]">
                    {req.villaName}
                  </h3>
                  <p className="text-[11px] font-medium text-[#202020] dark:text-[#FCFBF8] mt-0.5">
                    {req.guestName} ({req.guests} Guests)
                  </p>
                  <p className="text-[11px] text-[#66635F] dark:text-[#BDB8B0] truncate">
                    {req.guestEmail} • {req.guestPhone}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#66635F] dark:text-[#BDB8B0]">Stay Schedule:</span>
                    <span className="font-semibold text-[#202020] dark:text-[#FCFBF8]">
                      {new Date(req.checkIn).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      →{" "}
                      {new Date(req.checkOut).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>

                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#66635F] dark:text-[#BDB8B0]">Total Quoted:</span>
                    <span className="font-bold text-[#202020] dark:text-[#FCFBF8]">
                      {formatCurrency(req.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => handleApproveBooking(req._id)}
                    disabled={approvingBookingId === req._id}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-[#3F7658] hover:bg-[#325e46] text-white text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer transition-all"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{approvingBookingId === req._id ? "Approving..." : "Approve"}</span>
                  </button>

                  <button
                    onClick={() => {
                      setRejectingBooking(req);
                      setRejectionReasonText("");
                    }}
                    className="py-1.5 px-3 rounded-lg bg-[#C94A4A]/10 hover:bg-[#C94A4A]/20 text-[#C94A4A] border border-[#C94A4A]/30 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-all"
                  >
                    Reject
                  </button>

                  <button
                    onClick={() => {
                      setSelectedBooking(req);
                      setNotesDraft(req.notes || "");
                      setShowCancelConfirm(false);
                    }}
                    className="p-1.5 rounded-lg border border-[#DAD7D1] dark:border-[#383633] text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] dark:hover:text-white cursor-pointer"
                    title="View Request Details"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ================= 2. ALL RESERVATIONS SEARCH & FILTER BAR ================= */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] shadow-xs space-y-3 sm:space-y-0 sm:flex sm:items-center sm:gap-3 justify-between">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#66635F] dark:text-[#BDB8B0]" />
          <input
            type="text"
            placeholder="Search guest name, email, phone, villa, or booking reference..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs text-[#202020] dark:text-[#FCFBF8] placeholder-[#8A8782] focus:outline-none focus:border-[#202020] dark:focus:border-[#EFA1AA]"
          />
        </div>

        {/* Filters & Action */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs font-medium text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:border-[#202020] dark:focus:border-[#EFA1AA] cursor-pointer"
          >
            <option value="ALL">All Statuses ({bookings.length})</option>
            <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
            <option value="APPROVED">APPROVED (HOLD)</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="EXPIRED">EXPIRED</option>
          </select>

          {/* Payment Status Filter */}
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs font-medium text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:border-[#202020] dark:focus:border-[#EFA1AA] cursor-pointer"
          >
            <option value="ALL">All Payments</option>
            <option value="PAID">PAID (Full)</option>
            <option value="PARTIALLY_PAID">PARTIALLY PAID (50% Advance)</option>
            <option value="UNPAID">UNPAID</option>
            <option value="FAILED">FAILED</option>
          </select>

          {/* Villa Filter */}
          {villas.length > 0 && (
            <select
              value={villaFilter}
              onChange={(e) => setVillaFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs font-medium text-[#202020] dark:text-[#FCFBF8] focus:outline-none focus:border-[#202020] dark:focus:border-[#EFA1AA] cursor-pointer"
            >
              <option value="ALL">All Villas</option>
              {villas.map((v) => (
                <option key={v.id} value={v.name}>
                  {v.name}
                </option>
              ))}
            </select>
          )}

          {/* New Manual Booking Button */}
          <button
            onClick={() => {
              setManualError("");
              setIsManualModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#202020] hover:bg-[#333333] text-white text-xs font-semibold uppercase tracking-wider transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#EFA1AA]" />
            <span>Manual Booking</span>
          </button>
        </div>
      </div>

      {/* ================= 3. ALL RESERVATIONS TABLE ================= */}
      <div className="bg-white dark:bg-[#202020] rounded-xl border border-[#E8E8E8] dark:border-[#383633] shadow-xs overflow-hidden">
        {filteredBookings.length === 0 ? (
          <div className="p-12 text-center text-[#66635F] dark:text-[#BDB8B0] text-xs">
            <BookOpenCheck className="w-8 h-8 text-[#8A8782] mx-auto mb-2 opacity-60" />
            <span>No reservations match the selected search criteria.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E8E8E8] dark:border-[#383633] bg-[#F7F6F3] dark:bg-[#171717] text-[#66635F] dark:text-[#BDB8B0] uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4 font-semibold">Ref &amp; Guest</th>
                  <th className="py-3 px-4 font-semibold">Villa Residence</th>
                  <th className="py-3 px-4 font-semibold">Schedule</th>
                  <th className="py-3 px-4 font-semibold">Financials</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Payment</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E8] dark:divide-[#383633]">
                {filteredBookings.map((b) => {
                  const checkInStr = new Date(b.checkIn).toLocaleDateString("en-IN", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });
                  const checkOutStr = new Date(b.checkOut).toLocaleDateString("en-IN", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });

                  return (
                    <tr
                      key={b._id}
                      className="hover:bg-[#F7F6F3]/50 dark:hover:bg-[#171717]/50 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-[10px] text-[#66635F] dark:text-[#BDB8B0] block">
                          #{b._id.slice(-8).toUpperCase()}
                        </span>
                        <span className="font-semibold text-[#202020] dark:text-[#FCFBF8] block">
                          {b.guestName}
                        </span>
                        <span className="text-[11px] text-[#66635F] dark:text-[#BDB8B0] block">
                          {b.guestEmail}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-[#202020] dark:text-[#FCFBF8] block">
                          {b.villaName}
                        </span>
                        <span className="text-[10px] text-[#66635F] dark:text-[#BDB8B0]">
                          {b.guests} Guests
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-[#202020] dark:text-[#FCFBF8]">
                        <span className="font-medium block">{checkInStr}</span>
                        <span className="text-[10px] text-[#66635F] dark:text-[#BDB8B0] block">
                          to {checkOutStr}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-bold text-[#202020] dark:text-[#FCFBF8] block">
                          {formatCurrency(b.totalAmount)}
                        </span>
                        {typeof b.remainingAmount === "number" && b.remainingAmount > 0 && (
                          <span className="text-[10px] text-[#D9822B] font-medium block">
                            Bal: {formatCurrency(b.remainingAmount)}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">{renderStatusBadge(b.status)}</td>

                      <td className="py-3.5 px-4">{renderPaymentBadge(b.paymentStatus)}</td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            setSelectedBooking(b);
                            setNotesDraft(b.notes || "");
                            setShowCancelConfirm(false);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#202020] dark:text-[#FCFBF8] hover:text-[#EFA1AA] transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#EFA1AA]" />
                          <span>Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= MODAL: REJECT BOOKING REQUEST ================= */}
      {rejectingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#202020] rounded-2xl border border-[#E8E8E8] dark:border-[#383633] p-6 space-y-4 shadow-2xl text-xs text-[#202020] dark:text-[#FCFBF8]">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] dark:border-[#383633] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C94A4A]">
                  Admin Rejection
                </span>
                <h3 className="font-serif text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                  Reject Booking Request
                </h3>
              </div>
              <button
                onClick={() => setRejectingBooking(null)}
                className="p-1 rounded-lg text-[#66635F] hover:text-[#202020] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#66635F] dark:text-[#BDB8B0]">
              Rejecting this request will release all held dates immediately and send an explanation notification to <strong>{rejectingBooking.guestEmail}</strong>.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#202020] dark:text-[#FCFBF8] block">
                Rejection Reason *
              </label>
              <textarea
                rows={3}
                required
                placeholder="State why the booking request cannot be accommodated..."
                value={rejectionReasonText}
                onChange={(e) => setRejectionReasonText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs focus:outline-none focus:ring-1 focus:ring-[#202020]"
              />

              {/* Quick Preset Reason Pills */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  "Dates reserved for private owner event",
                  "Scheduled maintenance on requested dates",
                  "Guest count exceeds maximum capacity",
                  "Minimum stay requirement not met",
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectionReasonText(preset)}
                    className="px-2 py-0.5 rounded-md text-[10px] bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E8E8E8] dark:border-[#383633]">
              <button
                type="button"
                onClick={() => setRejectingBooking(null)}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#DAD7D1] dark:border-[#383633] text-[#202020] dark:text-[#FCFBF8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRejection}
                disabled={isUpdatingStatus}
                className="px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl bg-[#C94A4A] hover:bg-[#b03e3e] text-white cursor-pointer shadow-xs"
              >
                {isUpdatingStatus ? "Rejecting..." : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: MANUAL BOOKING CREATION ================= */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-[#202020] rounded-2xl border border-[#E8E8E8] dark:border-[#333333] p-6 space-y-4 shadow-2xl text-xs text-[#202020] dark:text-[#FCFBF8]">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] dark:border-[#333333] pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#202020] dark:text-[#FCFBF8]">
                  Create Manual / Direct Booking
                </h3>
                <p className="text-[11px] text-[#66635F] dark:text-[#BDB8B0]">
                  Reserve villa dates directly for offline, phone, or administrative bookings.
                </p>
              </div>
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="p-1 rounded-lg text-[#66635F] dark:text-[#BDB8B0] hover:bg-[#F7F7F6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {manualError && (
              <div className="p-3 rounded-lg bg-[#C94A4A]/10 border border-[#C94A4A]/30 text-[#C94A4A] text-xs">
                {manualError}
              </div>
            )}

            <form onSubmit={handleManualBookingSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] mb-1">
                  Select Villa Residence *
                </label>
                <select
                  required
                  value={manualVillaId}
                  onChange={(e) => setManualVillaId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs font-semibold focus:border-[#EFA1AA] focus:outline-hidden"
                >
                  {villas.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} (Max {v.maxGuests} Guests • ₹{v.pricePerNight.toLocaleString("en-IN")}/night)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] mb-1">
                    Check-In Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={manualCheckIn}
                    onChange={(e) => setManualCheckIn(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs focus:border-[#EFA1AA] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] mb-1">
                    Check-Out Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={manualCheckOut}
                    onChange={(e) => setManualCheckOut(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs focus:border-[#EFA1AA] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] mb-1">
                    Number of Guests *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedVilla?.maxGuests || 10}
                    required
                    value={manualGuests}
                    onChange={(e) => setManualGuests(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs font-semibold focus:border-[#EFA1AA] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] mb-1">
                    Booking Source
                  </label>
                  <select
                    value={manualSource}
                    onChange={(e) => setManualSource(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs font-medium focus:border-[#EFA1AA] focus:outline-hidden"
                  >
                    <option value="ADMIN">ADMIN (Direct Manual)</option>
                    <option value="PHONE">PHONE</option>
                    <option value="WHATSAPP">WHATSAPP</option>
                    <option value="AIRBNB">AIRBNB</option>
                    <option value="BOOKING_COM">BOOKING.COM</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] mb-1">
                  Guest Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul Sharma"
                  value={manualGuestName}
                  onChange={(e) => setManualGuestName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs focus:border-[#EFA1AA] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] mb-1">
                    Guest Email *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="guest@example.com"
                    value={manualGuestEmail}
                    onChange={(e) => setManualGuestEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs focus:border-[#EFA1AA] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0] mb-1">
                    Guest Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={manualGuestPhone}
                    onChange={(e) => setManualGuestPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs focus:border-[#EFA1AA] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] space-y-2">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0]">
                  Payment Authority Status
                </label>
                <div className="flex items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="manualPaymentStatus"
                      value="PAID"
                      checked={manualPaymentStatus === "PAID"}
                      onChange={() => setManualPaymentStatus("PAID")}
                      className="accent-[#202020]"
                    />
                    <span className="font-semibold text-[#3F7658]">Mark as PAID (Direct Payment)</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="manualPaymentStatus"
                      value="UNPAID"
                      checked={manualPaymentStatus === "UNPAID"}
                      onChange={() => setManualPaymentStatus("UNPAID")}
                      className="accent-[#202020]"
                    />
                    <span className="font-semibold text-[#D9822B]">Mark as UNPAID (Pending)</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E8E8E8] dark:border-[#333333] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#DAD7D1] dark:border-[#383633]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingManual}
                  className="px-5 py-2 text-xs font-bold rounded-lg bg-[#202020] hover:bg-[#333333] text-white transition-colors uppercase tracking-wider shadow-xs"
                >
                  {submittingManual ? "Creating..." : "Confirm Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: ENHANCED BOOKING DETAILS DRAWER ================= */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#202020] rounded-2xl border border-[#E8E8E8] dark:border-[#383633] p-6 space-y-4 shadow-2xl text-xs text-[#202020] dark:text-[#FCFBF8]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E8E8E8] dark:border-[#383633] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#EFA1AA] block">
                  Reservation Record
                </span>
                <h3 className="font-serif text-xl font-bold text-[#202020] dark:text-[#FCFBF8]">
                  #{selectedBooking._id.slice(-8).toUpperCase()}
                </h3>
              </div>
              <button
                onClick={() => {
                  setSelectedBooking(null);
                  setShowCancelConfirm(false);
                }}
                className="p-1 rounded-lg text-[#66635F] dark:text-[#BDB8B0] hover:bg-[#F7F6F3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* If pending approval, show prominent Action Banner */}
            {selectedBooking.status === "PENDING_APPROVAL" && (
              <div className="p-3.5 rounded-xl bg-[#D9822B]/15 border border-[#D9822B]/35 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#D9822B] flex-shrink-0" />
                  <span className="text-xs font-semibold text-[#202020] dark:text-[#FCFBF8]">
                    This request is pending your review.
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleApproveBooking(selectedBooking._id)}
                    disabled={approvingBookingId === selectedBooking._id}
                    className="px-3 py-1.5 rounded-lg bg-[#3F7658] hover:bg-[#325e46] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    {approvingBookingId === selectedBooking._id ? "Approving..." : "Approve Request"}
                  </button>
                  <button
                    onClick={() => {
                      setRejectingBooking(selectedBooking);
                      setRejectionReasonText("");
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#C94A4A] hover:bg-[#b03e3e] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            )}

            {/* Residence & Visual Preview */}
            <div className="p-3.5 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] flex items-center gap-3">
              {selectedBooking.villaImage && (
                <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-[#202020] flex-shrink-0">
                  <Image
                    src={selectedBooking.villaImage}
                    alt={selectedBooking.villaName}
                    fill
                    sizes="60px"
                    className="object-cover"
                  />
                </div>
              )}
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0] tracking-wider block">
                  Villa Residence
                </span>
                <span className="font-serif text-base font-bold text-[#202020] dark:text-[#FCFBF8] block">
                  {selectedBooking.villaName}
                </span>
                <span className="text-[11px] text-[#66635F] dark:text-[#BDB8B0] flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#EFA1AA]" />
                  <span>{getVillaAddress(selectedBooking.villaLocation, "Udaipur, Rajasthan")}</span>
                </span>
              </div>
            </div>

            {/* Guest Details */}
            <div className="p-3.5 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] space-y-2">
              <span className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0] tracking-wider block">
                Guest Information
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[#66635F] dark:text-[#BDB8B0] block text-[10px]">Guest Name</span>
                  <span className="font-semibold">{selectedBooking.guestName}</span>
                </div>
                <div>
                  <span className="text-[#66635F] dark:text-[#BDB8B0] block text-[10px]">Email</span>
                  <span className="font-semibold truncate block">{selectedBooking.guestEmail}</span>
                </div>
                <div>
                  <span className="text-[#66635F] dark:text-[#BDB8B0] block text-[10px]">Phone</span>
                  <span className="font-semibold">{selectedBooking.guestPhone || "N/A"}</span>
                </div>
                <div>
                  <span className="text-[#66635F] dark:text-[#BDB8B0] block text-[10px]">Guests</span>
                  <span className="font-semibold">{selectedBooking.guests} Guests</span>
                </div>
              </div>
            </div>

            {/* Financial Breakdown & Balances */}
            <div className="p-4 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] space-y-3">
              <div className="flex items-center justify-between border-b border-[#E8E8E8] dark:border-[#383633] pb-2">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0] block">
                    Financial Summary
                  </span>
                  <span className="font-serif text-lg font-bold text-[#202020] dark:text-[#FCFBF8]">
                    {formatCurrency(selectedBooking.totalAmount)}
                  </span>
                </div>

                <div className="text-right space-y-1">
                  {renderStatusBadge(selectedBooking.status)}
                  <div>{renderPaymentBadge(selectedBooking.paymentStatus)}</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="p-2 rounded-lg bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633]">
                  <span className="text-[9px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0] block">
                    Total
                  </span>
                  <span className="font-bold text-xs">{formatCurrency(selectedBooking.totalAmount)}</span>
                </div>

                <div className="p-2 rounded-lg bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633]">
                  <span className="text-[9px] uppercase font-semibold text-[#3F7658] block">
                    Amount Paid
                  </span>
                  <span className="font-bold text-xs text-[#3F7658]">
                    {formatCurrency(selectedBooking.amountPaid || 0)}
                  </span>
                </div>

                <div className="p-2 rounded-lg bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633]">
                  <span className="text-[9px] uppercase font-semibold text-[#D9822B] block">
                    Outstanding
                  </span>
                  <span className="font-bold text-xs text-[#D9822B]">
                    {formatCurrency(selectedBooking.remainingAmount || 0)}
                  </span>
                </div>
              </div>
            </div>

            {/* Nightly Breakdown */}
            {selectedBooking.nightlyRates && selectedBooking.nightlyRates.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] space-y-2">
                <span className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0] tracking-wider block">
                  Nightly Pricing Breakdown
                </span>
                <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                  {selectedBooking.nightlyRates.map((r, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between py-1 border-b border-[#E8E8E8] dark:border-[#383633] text-[11px] last:border-b-0"
                    >
                      <span className="text-[#66635F] dark:text-[#BDB8B0]">
                        Night {i + 1} ({r.date}) —{" "}
                        <span className="text-[10px] font-semibold text-[#202020] dark:text-[#FCFBF8]">
                          {r.ruleName || r.ruleType || "Standard"}
                        </span>
                      </span>
                      <span className="font-bold text-[#202020] dark:text-[#FCFBF8]">
                        {formatCurrency(r.price)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Payment History Table */}
            {selectedBooking.payments && selectedBooking.payments.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] space-y-2">
                <span className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0] tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Payment Transactions History</span>
                </span>
                <div className="space-y-1.5">
                  {selectedBooking.payments.map((p, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-lg bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] text-[11px] flex items-center justify-between"
                    >
                      <div>
                        <span className="font-bold uppercase text-[10px] px-1.5 py-0.5 rounded bg-[#3F7658]/15 text-[#3F7658] mr-1.5">
                          {p.paymentType}
                        </span>
                        <span className="font-mono text-[10px] text-[#66635F] dark:text-[#BDB8B0]">
                          {p.razorpayPaymentId}
                        </span>
                        <div className="text-[10px] text-[#8A8782] mt-0.5">
                          {new Date(p.paidAt).toLocaleString("en-IN")}
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-bold text-xs text-[#3F7658]">
                          {formatCurrency(p.amount)}
                        </span>
                        <span className="text-[9px] uppercase text-[#3F7658] block">SUCCESS</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Booking Status History Timeline */}
            {selectedBooking.statusHistory && selectedBooking.statusHistory.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] space-y-2">
                <span className="text-[10px] uppercase font-semibold text-[#66635F] dark:text-[#BDB8B0] tracking-wider flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  <span>Booking Lifecycle Audit Trail</span>
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {selectedBooking.statusHistory.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-lg bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383633] text-[11px] space-y-0.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[10px] uppercase text-[#202020] dark:text-[#FCFBF8]">
                          {item.status}
                        </span>
                        <span className="text-[10px] text-[#8A8782]">
                          {new Date(item.changedAt).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#66635F] dark:text-[#BDB8B0]">
                        {item.reason} {item.changedBy ? `(${item.changedBy})` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Rejection Reason (if rejected) */}
            {selectedBooking.status === "REJECTED" && selectedBooking.rejectionReason && (
              <div className="p-3 rounded-xl bg-[#C94A4A]/10 border border-[#C94A4A]/30 text-xs">
                <span className="font-bold text-[#C94A4A] block mb-0.5 uppercase text-[10px]">
                  Rejection Reason
                </span>
                <p className="text-[#202020] dark:text-[#FCFBF8]">{selectedBooking.rejectionReason}</p>
              </div>
            )}

            {/* Admin Notes Section */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#66635F] dark:text-[#BDB8B0]">
                Admin Notes
              </label>
              <div className="flex gap-2">
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Add internal notes..."
                  className="flex-1 px-3 py-2 rounded-lg bg-[#F7F6F3] dark:bg-[#171717] border border-[#DAD7D1] dark:border-[#383633] text-xs focus:border-[#EFA1AA] focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  disabled={isUpdatingStatus}
                  className="px-3 py-2 bg-[#202020] hover:bg-[#333333] text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Inline Cancel Confirmation */}
            {showCancelConfirm &&
              selectedBooking.status !== "CANCELLED" &&
              selectedBooking.status !== "REJECTED" && (
                <div className="p-3.5 rounded-xl bg-[#C94A4A]/10 border border-[#C94A4A]/30 space-y-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#C94A4A] uppercase tracking-wider">
                      Confirm Reservation Cancellation
                    </p>
                    <p className="text-xs text-[#202020] dark:text-[#FCFBF8]">
                      Are you sure you want to cancel booking #{selectedBooking._id.slice(-8).toUpperCase()}? Any active payment hold will be released immediately and these dates will become available again.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCancelBooking}
                      disabled={isUpdatingStatus}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#C94A4A] hover:bg-[#B23B3B] disabled:opacity-50 text-white cursor-pointer"
                    >
                      {isUpdatingStatus ? "Cancelling..." : "Confirm Cancel"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancelConfirm(false)}
                      disabled={isUpdatingStatus}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#DAD7D1] dark:border-[#383633] bg-white dark:bg-[#202020] text-[#202020] dark:text-[#FCFBF8] hover:bg-[#F7F6F3] dark:hover:bg-[#171717] disabled:opacity-50 cursor-pointer"
                    >
                      Keep Booking
                    </button>
                  </div>
                </div>
              )}

            {/* Modal Footer */}
            <div className="pt-3 border-t border-[#E8E8E8] dark:border-[#383633] flex items-center justify-between">
              {selectedBooking.status !== "CANCELLED" &&
              selectedBooking.status !== "REJECTED" &&
              !showCancelConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowCancelConfirm(true)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#C94A4A]/10 text-[#C94A4A] border border-[#C94A4A]/30 hover:bg-[#C94A4A]/20 cursor-pointer"
                >
                  Cancel Reservation
                </button>
              ) : (
                <div />
              )}

              <button
                onClick={() => {
                  setSelectedBooking(null);
                  setShowCancelConfirm(false);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#202020] hover:bg-[#333333] text-white cursor-pointer"
              >
                Close Window
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
