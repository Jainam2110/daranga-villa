import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import Villa, { IVilla } from "@/models/Villa";
import { AdminLayoutShell } from "@/components/admin/admin-layout-shell";
import { AdminPricingClient, SerializedPricingVilla } from "@/components/admin/admin-pricing-client";
import { getVillaAddress } from "@/lib/utils/villa-location";

export default async function AdminPricingPage() {
  const admin = await getAuthenticatedAdmin();

  if (!admin) {
    redirect("/login");
  }

  await connectToDatabase();

  const villasRaw = await Villa.find({})
    .sort({ name: 1 })
    .lean<IVilla[]>();

  const serializedVillas: SerializedPricingVilla[] = villasRaw.map((v) => ({
    _id: v._id.toString(),
    name: v.name,
    slug: v.slug,
    location: getVillaAddress(v.location, "Udaipur, Rajasthan"),
    pricePerNight: v.pricePerNight,
    weekendPricePerNight: v.weekendPricePerNight,
    maxGuests: v.maxGuests,
    status: v.status,
  }));

  return (
    <AdminLayoutShell adminName={admin.name} adminEmail={admin.email} pageTitle="Pricing">
      <div className="hidden sm:block border-b border-[#E8E6E2] dark:border-[#383633] pb-5">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#FCFBF8]">
          Pricing
        </h1>
        <p className="text-xs sm:text-sm text-[#66635F] dark:text-[#BDB8B0] mt-0.5">
          Configure daily calendar rates, date-specific overrides, bulk pricing, seasonal periods, and weekend rates.
        </p>
      </div>

      <AdminPricingClient initialVillas={serializedVillas} />
    </AdminLayoutShell>
  );
}
