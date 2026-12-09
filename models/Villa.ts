import mongoose, { Schema, Document, Model } from "mongoose";

export interface IVillaImage {
  url: string;
  publicId?: string;
  category?: string;
  label?: string;
}

export interface IVillaLocation {
  address: string;
  latitude: number;
  longitude: number;
  placeId?: string;
}

export interface IVilla extends Document {
  name: string;
  slug: string;
  description?: string;
  location?: IVillaLocation | string;
  zone?: string;
  googleMapsUrl?: string;
  reviewsUrl?: string;
  rating?: number;
  reviewsCount?: number;
  latitude?: number;
  longitude?: number;
  placeId?: string;
  mapX?: number;
  mapY?: number;
  images: (IVillaImage | string)[];
  pricePerNight: number;
  weekendPricePerNight?: number;
  maxGuests: number;
  bedrooms?: number;
  bathrooms?: number;
  amenities: string[];
  houseRules: string[];
  cancellationPolicy?: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt: Date;
  updatedAt: Date;
}

const VillaSchema = new Schema<IVilla>(
  {
    name: {
      type: String,
      required: [true, "Villa name is required"],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, "Villa slug is required"],
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    description: {
      type: String,
      default: "",
    },
    location: {
      type: Schema.Types.Mixed,
      required: false,
    },
    zone: {
      type: String,
      default: "",
    },
    googleMapsUrl: {
      type: String,
      default: "",
      trim: true,
    },
    reviewsUrl: {
      type: String,
      default: "",
      trim: true,
    },
    rating: {
      type: Number,
      required: false,
      min: [0, "Rating must be non-negative"],
      max: [5, "Rating cannot exceed 5"],
    },
    reviewsCount: {
      type: Number,
      required: false,
      min: [0, "Reviews count must be non-negative"],
    },
    latitude: {
      type: Number,
      required: false,
    },
    longitude: {
      type: Number,
      required: false,
    },
    placeId: {
      type: String,
      default: "",
      trim: true,
    },
    mapX: {
      type: Number,
      default: 50,
    },
    mapY: {
      type: Number,
      default: 50,
    },
    images: {
      type: [Schema.Types.Mixed],
      default: [],
    },
    pricePerNight: {
      type: Number,
      required: [true, "Price per night is required"],
      min: [0, "Price must be a non-negative number"],
    },
    weekendPricePerNight: {
      type: Number,
      required: false,
      min: [0, "Weekend price must be a non-negative number"],
    },
    maxGuests: {
      type: Number,
      required: [true, "Max guests is required"],
      min: [1, "Max guests must be at least 1"],
    },
    bedrooms: {
      type: Number,
      default: 1,
    },
    bathrooms: {
      type: Number,
      default: 1,
    },
    amenities: {
      type: [String],
      default: [],
    },
    houseRules: {
      type: [String],
      default: [],
    },
    cancellationPolicy: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
    },
  },
  {
    timestamps: true,
  }
);

// Prevent re-compilation of model during hot reload in development,
// but re-register if new schema paths were added to VillaSchema.
if (
  mongoose.models.Villa &&
  (!mongoose.models.Villa.schema.path("reviewsUrl") ||
    !mongoose.models.Villa.schema.path("rating") ||
    !mongoose.models.Villa.schema.path("reviewsCount") ||
    !mongoose.models.Villa.schema.path("weekendPricePerNight"))
) {
  try {
    mongoose.deleteModel("Villa");
  } catch {
    delete mongoose.models.Villa;
  }
}

const Villa: Model<IVilla> =
  mongoose.models.Villa || mongoose.model<IVilla>("Villa", VillaSchema);

export default Villa;
