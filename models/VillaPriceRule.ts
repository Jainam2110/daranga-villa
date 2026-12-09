import mongoose, { Schema, Document, Model } from "mongoose";

export type PriceRuleType = "DATE_SPECIFIC" | "SEASONAL" | "WEEKEND_OVERRIDE";

export interface IVillaPriceRule extends Document {
  villaId: mongoose.Types.ObjectId;
  type: PriceRuleType;
  name: string;
  pricePerNight: number;
  startDate: Date;
  endDate: Date;
  priority?: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const VillaPriceRuleSchema = new Schema<IVillaPriceRule>(
  {
    villaId: {
      type: Schema.Types.ObjectId,
      ref: "Villa",
      required: [true, "Villa ID is required"],
      index: true,
    },
    type: {
      type: String,
      enum: ["DATE_SPECIFIC", "SEASONAL", "WEEKEND_OVERRIDE"],
      required: [true, "Price rule type is required"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Rule name is required"],
      trim: true,
    },
    pricePerNight: {
      type: Number,
      required: [true, "Price per night is required"],
      min: [0, "Price must be a positive number"],
    },
    startDate: {
      type: Date,
      required: [true, "Start date is required"],
      index: true,
    },
    endDate: {
      type: Date,
      required: [true, "End date is required"],
      index: true,
    },
    priority: {
      type: Number,
      default: 0,
    },
    notes: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for efficient date overlap lookup per villa
VillaPriceRuleSchema.index({ villaId: 1, type: 1, startDate: 1, endDate: 1 });

const VillaPriceRule: Model<IVillaPriceRule> =
  mongoose.models.VillaPriceRule ||
  mongoose.model<IVillaPriceRule>("VillaPriceRule", VillaPriceRuleSchema);

export default VillaPriceRule;

