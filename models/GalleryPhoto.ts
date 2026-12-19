import mongoose, { Schema, Document, Model } from "mongoose";

export interface IGalleryPhoto extends Document {
  url: string;
  title: string;
  category: string;
  publicId: string;
  order: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const GalleryPhotoSchema = new Schema<IGalleryPhoto>(
  {
    url: { type: String, required: true, trim: true },
    title: { type: String, default: "", trim: true },
    category: { type: String, default: "Exteriors", trim: true },
    publicId: { type: String, default: "" },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const GalleryPhoto: Model<IGalleryPhoto> =
  mongoose.models.GalleryPhoto ||
  mongoose.model<IGalleryPhoto>("GalleryPhoto", GalleryPhotoSchema);

export default GalleryPhoto;
