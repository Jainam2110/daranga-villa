export const GALLERY_CATEGORIES = [
  "Exteriors",
  "Pools",
  "Interiors",
  "Lawns & Dining",
  "Views",
] as const;

export interface GalleryPhotoData {
  _id: string;
  id: string;
  url: string;
  title: string;
  category: string;
  publicId: string;
  order: number;
  isActive: boolean;
}
