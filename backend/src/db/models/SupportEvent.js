import mongoose from "mongoose";

const supportEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true },
    orderId: { type: String, default: null },
    userId: { type: String, default: null },
    type: { type: String },
    description: { type: String },
    resolution: { type: String, default: null },
    createdAt: { type: String },
    resolvedAt: { type: String, default: null },
  },
  { versionKey: false },
);

export const SupportEvent = mongoose.model("SupportEvent", supportEventSchema);
