import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getAuthenticatedAdmin } from "@/lib/auth";
import GalleryPhoto from "@/models/GalleryPhoto";
import { serializeGalleryPhoto } from "@/lib/api/gallery";
import cloudinary from "@/lib/cloudinary";

export async function GET() {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();
    const photos = await GalleryPhoto.find({})
      .sort({ order: 1, createdAt: 1 })
      .lean();

    return NextResponse.json({
      photos: photos.map(serializeGalleryPhoto),
    });
  } catch (error) {
    console.error("GET /api/admin/gallery error:", error);
    return NextResponse.json(
      { error: "Failed to fetch gallery photos" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    await connectToDatabase();

    const maxOrderDoc = await GalleryPhoto.findOne({})
      .sort({ order: -1 })
      .lean();
    let nextOrder = (maxOrderDoc?.order ?? -1) + 1;

    // Support both batch creation ({ photos: [...] }) and single photo ({ url, ... })
    const rawItems: Array<{
      url?: string;
      title?: string;
      category?: string;
      publicId?: string;
      isActive?: boolean;
    }> = Array.isArray(body.photos) ? body.photos : [body];

    const validDocs = rawItems
      .filter((item) => item && typeof item.url === "string" && item.url.trim())
      .map((item) => {
        const order = nextOrder++;
        return {
          url: String(item.url).trim(),
          title: item.title ? String(item.title).trim() : "",
          category: item.category ? String(item.category).trim() : "Exteriors",
          publicId: item.publicId ? String(item.publicId).trim() : "",
          order,
          isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
        };
      });

    if (validDocs.length === 0) {
      return NextResponse.json(
        { error: "At least one valid image URL is required" },
        { status: 400 }
      );
    }

    const inserted = await GalleryPhoto.insertMany(validDocs);

    return NextResponse.json(
      {
        message: `${inserted.length} photo${inserted.length > 1 ? "s" : ""} added to gallery`,
        photos: inserted.map(serializeGalleryPhoto),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/gallery error:", error);
    return NextResponse.json(
      { error: "Failed to add gallery photo(s)" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { photos } = body;

    if (!Array.isArray(photos)) {
      return NextResponse.json(
        { error: "Invalid payload, array of photos expected" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    await Promise.all(
      photos.map((photo, index) => {
        const photoId = photo._id || photo.id;
        if (!photoId) return Promise.resolve(null);
        return GalleryPhoto.findByIdAndUpdate(
          photoId,
          {
            order: index,
            ...(photo.isActive !== undefined && {
              isActive: Boolean(photo.isActive),
            }),
          },
          { new: true }
        );
      })
    );

    const updated = await GalleryPhoto.find({})
      .sort({ order: 1, createdAt: 1 })
      .lean();

    return NextResponse.json({
      message: "Gallery order updated",
      photos: updated.map(serializeGalleryPhoto),
    });
  } catch (error) {
    console.error("PUT /api/admin/gallery error:", error);
    return NextResponse.json(
      { error: "Failed to reorder gallery photos" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const ids: string[] = Array.isArray(body?.ids) ? body.ids : [];

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "No photo IDs provided for deletion" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const docs = await GalleryPhoto.find({ _id: { $in: ids } }).lean();

    await Promise.all(
      docs
        .filter((d) => d.publicId)
        .map((d) =>
          cloudinary.uploader
            .destroy(d.publicId)
            .catch((err) => console.error("Cloudinary cleanup warning:", err))
        )
    );

    await GalleryPhoto.deleteMany({ _id: { $in: ids } });

    return NextResponse.json({
      message: `${docs.length} photo${docs.length === 1 ? "" : "s"} deleted`,
      deletedIds: docs.map((d) => String(d._id)),
    });
  } catch (error) {
    console.error("DELETE /api/admin/gallery error:", error);
    return NextResponse.json(
      { error: "Failed to delete gallery photos" },
      { status: 500 }
    );
  }
}
