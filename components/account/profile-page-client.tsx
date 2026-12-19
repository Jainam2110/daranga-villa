"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase/client";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import {
  User,
  Phone,
  Mail,
  CheckCircle2,
  AlertCircle,
  Edit3,
  KeyRound,
  Lock,
  LogOut,
  ArrowRight,
  Calendar,
  Compass,
} from "lucide-react";

function formatAuthProviders(providers?: string[]): string {
  const list = providers && providers.length > 0 ? providers : ["password"];
  return list
    .map((provider) => {
      if (provider === "password") return "Email & Password";
      if (provider === "google.com") return "Google";
      if (provider === "phone") return "Phone";
      return provider;
    })
    .join(", ");
}

export function ProfilePageClient() {
  const router = useRouter();
  const { customer, firebaseUser, loading, logout, updateProfile } = useCustomerAuth();

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>("");
  const [editPhone, setEditPhone] = useState<string>("");
  const [profileSaving, setProfileSaving] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<boolean>(false);

  // Security / Password Reset State
  const [passwordResetSending, setPasswordResetSending] = useState<boolean>(false);
  const [passwordResetSuccess, setPasswordResetSuccess] = useState<string | null>(null);
  const [passwordResetError, setPasswordResetError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !firebaseUser) {
      router.push("/login?redirect=/account");
    }
  }, [loading, firebaseUser, router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(false);

    if (!editName.trim()) {
      setProfileError("Full name is required.");
      return;
    }

    setProfileSaving(true);
    try {
      await updateProfile(editName.trim(), editPhone.trim());
      setProfileSuccess(true);
      setIsEditingProfile(false);
      setTimeout(() => setProfileSuccess(false), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update profile details.";
      setProfileError(msg);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSendPasswordReset = async () => {
    const targetEmail = customer?.email || firebaseUser?.email;
    if (!targetEmail) {
      setPasswordResetError("No email address found for this account.");
      return;
    }

    setPasswordResetSending(true);
    setPasswordResetError(null);
    setPasswordResetSuccess(null);

    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setPasswordResetSuccess(`Password reset email sent to ${targetEmail}. Please check your inbox.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not send password reset email.";
      setPasswordResetError(msg);
    } finally {
      setPasswordResetSending(false);
    }
  };

  if (loading || (!customer && !firebaseUser)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFBF9] dark:bg-[#171717]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-7 h-7 border-2 border-[#202020] dark:border-[#EFA1AA] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs uppercase tracking-[0.2em] text-[#666666] dark:text-[#BDBDBD]">
            Loading profile
          </span>
        </div>
      </div>
    );
  }

  const displayName = customer?.name || firebaseUser?.displayName || "Guest";
  const displayEmail = customer?.email || firebaseUser?.email || "No email on record";
  const displayPhone = customer?.phone || firebaseUser?.phoneNumber || "Not provided";
  const initial = displayName.trim().charAt(0).toUpperCase() || "G";

  return (
    <div className="min-h-screen bg-[#FCFBF9] dark:bg-[#171717] text-[#202020] dark:text-[#FCFBF8] flex flex-col justify-between transition-colors duration-200">
      <Navbar transparentOnTop={false} />

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-20">
        {/* ================= PAGE HEADER ================= */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 mb-8 border-b border-[#E8E8E8] dark:border-[#383838]">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#F4F0EA] dark:bg-[#242424] border border-[#E5DFD5] dark:border-[#383838] flex items-center justify-center font-serif text-2xl sm:text-[28px] font-normal text-[#202020] dark:text-[#FCFBF8] flex-shrink-0">
              {initial}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C89D7C] dark:text-[#EFA1AA] mb-1">
                Account Profile
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#202020] dark:text-[#FCFBF8] tracking-tight truncate">
                {displayName}
              </h1>
              <p className="text-sm text-[#666666] dark:text-[#BDBDBD] font-light mt-1 truncate">
                {displayEmail}
                {displayPhone !== "Not provided" ? ` · ${displayPhone}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
            <Link
              href="/account/bookings"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DCDCDC] dark:border-[#383838] bg-white dark:bg-[#202020] hover:border-[#202020] dark:hover:border-[#FCFBF8] text-xs font-medium text-[#202020] dark:text-[#FCFBF8] transition-colors"
            >
              <span>My Bookings</span>
            </Link>
            <Link
              href="/villas"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#202020] dark:bg-[#FCFBF9] hover:bg-[#333333] dark:hover:bg-[#E8E5DF] text-white dark:text-[#171717] text-xs font-medium transition-colors"
            >
              <span>Explore Villas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E5DFD5] dark:border-[#383838] hover:border-[#C94A4A] hover:text-[#9F3A3A] dark:hover:text-[#F49A9A] text-xs font-medium text-[#666666] dark:text-[#BDBDBD] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        <div className="space-y-6">
          {/* ================= PERSONAL DETAILS ================= */}
          <section className="rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] shadow-2xs p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#EFECE6] dark:border-[#2E2E2E]">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#202020] dark:text-[#FCFBF8]">
                  Personal Details
                </h2>
                <p className="text-sm text-[#666666] dark:text-[#BDBDBD] mt-1 font-light">
                  Your contact details used for booking confirmations and villa check-in.
                </p>
              </div>

              {!isEditingProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setEditName(customer?.name || firebaseUser?.displayName || "");
                    setEditPhone(customer?.phone || firebaseUser?.phoneNumber || "");
                    setIsEditingProfile(true);
                    setProfileError(null);
                  }}
                  className="px-4 py-2 rounded-full border border-[#DCDCDC] dark:border-[#383838] hover:border-[#202020] dark:hover:border-[#FCFBF8] text-xs font-medium text-[#202020] dark:text-[#FCFBF8] transition-colors inline-flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              )}
            </div>

            {profileSuccess && (
              <div className="mt-5 p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>Your profile details have been updated.</span>
              </div>
            )}

            {profileError && (
              <div className="mt-5 p-3.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{profileError}</span>
              </div>
            )}

            {!isEditingProfile ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6">
                <div className="space-y-1.5">
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#888888] dark:text-[#999999] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#C89D7C] dark:text-[#EFA1AA]" />
                    Full Name
                  </span>
                  <p className="text-sm sm:text-base font-medium text-[#202020] dark:text-[#FCFBF8] truncate">
                    {displayName}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#888888] dark:text-[#999999] flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#C89D7C] dark:text-[#EFA1AA]" />
                    Email Address
                  </span>
                  <p className="text-sm sm:text-base font-medium text-[#202020] dark:text-[#FCFBF8] break-all">
                    {displayEmail}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#888888] dark:text-[#999999] flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#C89D7C] dark:text-[#EFA1AA]" />
                    Phone Number
                  </span>
                  <p className="text-sm sm:text-base font-medium text-[#202020] dark:text-[#FCFBF8]">
                    {displayPhone}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-4 pt-6 max-w-2xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#666666] dark:text-[#999999] mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 rounded-xl bg-[#FCFBF9] dark:bg-[#171717] border border-[#DCDCDC] dark:border-[#383838] text-[#202020] dark:text-[#FCFBF8] text-sm focus:outline-none focus:border-[#202020] dark:focus:border-[#EFA1AA] transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#666666] dark:text-[#999999] mb-1.5">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#FCFBF9] dark:bg-[#171717] border border-[#DCDCDC] dark:border-[#383838] text-[#202020] dark:text-[#FCFBF8] text-sm focus:outline-none focus:border-[#202020] dark:focus:border-[#EFA1AA] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#666666] dark:text-[#999999] mb-1.5">
                    Email Address (Managed via Sign-In Provider)
                  </label>
                  <input
                    type="email"
                    value={displayEmail}
                    disabled
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F5F2ED] dark:bg-[#171717]/60 border border-[#E8E8E8] dark:border-[#383838] text-[#777777] dark:text-[#777777] text-sm cursor-not-allowed"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-5 py-2.5 rounded-full bg-[#202020] dark:bg-[#FCFBF9] hover:bg-[#333333] dark:hover:bg-[#E8E5DF] disabled:opacity-50 text-white dark:text-[#171717] text-xs font-medium transition-colors cursor-pointer"
                  >
                    {profileSaving ? "Saving..." : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingProfile(false);
                      setProfileError(null);
                    }}
                    className="px-5 py-2.5 rounded-full border border-[#DCDCDC] dark:border-[#383838] hover:border-[#202020] dark:hover:border-[#FCFBF8] text-[#555555] dark:text-[#BDBDBD] text-xs font-medium transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* ================= SECURITY & SIGN-IN ================= */}
          <section className="rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] shadow-2xs p-6 sm:p-8">
            <div className="pb-5 border-b border-[#EFECE6] dark:border-[#2E2E2E]">
              <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#202020] dark:text-[#FCFBF8]">
                Security &amp; Sign-In
              </h2>
              <p className="text-sm text-[#666666] dark:text-[#BDBDBD] mt-1 font-light">
                Manage your authentication method and password recovery.
              </p>
            </div>

            {passwordResetSuccess && (
              <div className="mt-5 p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{passwordResetSuccess}</span>
              </div>
            )}

            {passwordResetError && (
              <div className="mt-5 p-3.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{passwordResetError}</span>
              </div>
            )}

            <div className="divide-y divide-[#EFECE6] dark:divide-[#2E2E2E] pt-2">
              <div className="py-5 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <KeyRound className="w-4 h-4 text-[#C89D7C] dark:text-[#EFA1AA] mt-0.5 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#202020] dark:text-[#FCFBF8]">
                      Connected Sign-In Method
                    </p>
                    <p className="text-xs text-[#666666] dark:text-[#BDBDBD] mt-0.5 truncate">
                      {formatAuthProviders(customer?.authProviders)}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium flex-shrink-0">
                  Active
                </span>
              </div>

              <div className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Lock className="w-4 h-4 text-[#C89D7C] dark:text-[#EFA1AA] mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-[#202020] dark:text-[#FCFBF8]">
                      Account Password
                    </p>
                    <p className="text-xs text-[#666666] dark:text-[#BDBDBD] font-light mt-0.5">
                      Send a secure password reset link to {displayEmail}.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSendPasswordReset}
                  disabled={passwordResetSending}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-full border border-[#DCDCDC] dark:border-[#383838] hover:border-[#202020] dark:hover:border-[#FCFBF8] text-xs font-medium text-[#202020] dark:text-[#FCFBF8] disabled:opacity-50 transition-colors flex-shrink-0 cursor-pointer"
                >
                  {passwordResetSending ? "Sending..." : "Reset Password"}
                </button>
              </div>
            </div>
          </section>

          {/* ================= QUICK LINKS ================= */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              href="/account/bookings"
              className="group rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] hover:border-[#C89D7C] dark:hover:border-[#EFA1AA] p-6 shadow-2xs transition-colors flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#F5F2ED] dark:bg-[#262626] border border-[#E8E2D9] dark:border-[#383838] flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-4 h-4 text-[#202020] dark:text-[#FCFBF8]" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-normal text-[#202020] dark:text-[#FCFBF8]">
                    My Bookings
                  </h3>
                  <p className="text-xs text-[#666666] dark:text-[#BDBDBD] font-light mt-1">
                    Track approval updates, payment balances, and stay dates.
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#888888] group-hover:text-[#202020] dark:group-hover:text-[#FCFBF8] group-hover:translate-x-0.5 transition-all flex-shrink-0" />
            </Link>

            <Link
              href="/villas"
              className="group rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E8E8] dark:border-[#383838] hover:border-[#C89D7C] dark:hover:border-[#EFA1AA] p-6 shadow-2xs transition-colors flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#F5F2ED] dark:bg-[#262626] border border-[#E8E2D9] dark:border-[#383838] flex items-center justify-center flex-shrink-0">
                  <Compass className="w-4 h-4 text-[#202020] dark:text-[#FCFBF8]" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-normal text-[#202020] dark:text-[#FCFBF8]">
                    Browse Villas
                  </h3>
                  <p className="text-xs text-[#666666] dark:text-[#BDBDBD] font-light mt-1">
                    Explore our private villas and seasonal availability in Udaipur.
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#888888] group-hover:text-[#202020] dark:group-hover:text-[#FCFBF8] group-hover:translate-x-0.5 transition-all flex-shrink-0" />
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
