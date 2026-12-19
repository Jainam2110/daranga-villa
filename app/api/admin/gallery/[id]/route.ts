import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getAuthenticatedAdmin } from "@/lib/auth";
import GalleryPhoto from "@/models/GalleryPhoto";
import { serializeGalleryPhoto } from "@/lib/api/gallery";
import cloudinary from "@/lib/cloudinary";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();

    await connectToDatabase();

    const updated = await GalleryPhoto.findByIdAndUpdate(
      id,
      {
        ...(body.url && { url: String(body.url).trim() }),
        ...(body.title !== undefined && { title: String(body.title).trim() }),
        ...(body.category !== undefined && {
          category: String(body.category).trim(),
        }),
        ...(body.order !== undefined && { order: Number(body.order) }),
        ...(body.isActive !== undefined && { isActive: Boolean(body.isActive) }),
      },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { error: "Gallery photo not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Gallery photo updated",
      photo: serializeGalleryPhoto(updated),
    });
  } catch (error) {
    console.error("PUT /api/admin/gallery/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update gallery photo" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    await connectToDatabase();

    const photo = await GalleryPhoto.findById(id);
    if (!photo) {
      return NextResponse.json(
        { error: "Gallery photo not found" },
        { status: 404 }
      );
    }

    if (photo.publicId) {
      try {
        await cloudinary.uploader.destroy(photo.publicId);
      } catch (cloudErr) {
        console.error("Cloudinary cleanup error:", cloudErr);
      }
    }

    await GalleryPhoto.findByIdAndDelete(id);

    return NextResponse.json({ message: "Gallery photo deleted" });
  } catch (error) {
    console.error("DELETE /api/admin/gallery/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete gallery photo" },
      { status: 500 }
    );
  }
}
