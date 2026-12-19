import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { AdminLayoutShell } from "@/components/admin/admin-layout-shell";
import { AdminGalleryManagementClient } from "@/components/admin/admin-gallery-management-client";
import { connectToDatabase } from "@/lib/mongodb";
import GalleryPhoto from "@/models/GalleryPhoto";
import { serializeGalleryPhoto } from "@/lib/api/gallery";

export const revalidate = 0;

export default async function AdminGalleryPage() {
  const admin = await getAuthenticatedAdmin();

  if (!admin) {
    redirect("/login");
  }

  await connectToDatabase();
  const rawPhotos = await GalleryPhoto.find({})
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const photos = rawPhotos.map(serializeGalleryPhoto);

  return (
    <AdminLayoutShell
      adminName={admin.name}
      adminEmail={admin.email}
      pageTitle="Daranga Gallery"
    >
      <AdminGalleryManagementClient initialPhotos={photos} />
    </AdminLayoutShell>
  );
}
