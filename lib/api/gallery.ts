import { connectToDatabase } from "@/lib/mongodb";
import GalleryPhoto from "@/models/GalleryPhoto";
import { GALLERY_CATEGORIES, type GalleryPhotoData } from "@/types/gallery";

export { GALLERY_CATEGORIES, type GalleryPhotoData };

export function serializeGalleryPhoto(doc: {
  _id: unknown;
  url: string;
  title?: string;
  category?: string;
  publicId?: string;
  order?: number;
  isActive?: boolean;
}): GalleryPhotoData {
  const id = String(doc._id);
  return {
    _id: id,
    id,
    url: doc.url,
    title: doc.title ?? "",
    category: doc.category || "Exteriors",
    publicId: doc.publicId ?? "",
    order: doc.order ?? 0,
    isActive: doc.isActive ?? true,
  };
}

export async function getActiveGalleryPhotos(): Promise<GalleryPhotoData[]> {
  try {
    await connectToDatabase();
    const photos = await GalleryPhoto.find({ isActive: true })
      .sort({ order: 1, createdAt: 1 })
      .lean();

    return photos.map(serializeGalleryPhoto);
  } catch (err) {
    console.error("Failed to load active gallery photos:", err);
    return [];
  }
}
