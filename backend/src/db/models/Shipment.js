import mongoose from "mongoose";

const shipmentSchema = new mongoose.Schema(
  {
    shipmentId: { type: String, required: true, unique: true },
    orderId: { type: String, required: true },
    carrier: { type: String },
    trackingNumber: { type: String },
    status: { type: String },
    estimatedDelivery: { type: String, default: null },
    actualDelivery: { type: String, default: null },
    events: [
      {
        timestamp: { type: String },
        description: { type: String },
        _id: false,
      },
    ],
  },
  { versionKey: false },
);

export const Shipment = mongoose.model("Shipment", shipmentSchema);
