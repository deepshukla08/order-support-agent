import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    items: [
      {
        name: { type: String },
        qty: { type: Number },
        price: { type: Number },
        _id: false,
      },
    ],
    total: { type: Number },
    status: {
      type: String,
      enum: ["processing", "shipped", "delivered", "cancelled"],
    },
    paymentStatus: { type: String, enum: ["paid", "refunded", "pending"] },
    createdAt: { type: String },
    deliveredAt: { type: String, default: null },
    returnWindowDays: { type: Number, default: 30 },
    shippingAddress: {
      line1: String,
      city: String,
      state: String,
      zip: String,
      _id: false,
    },
  },
  { versionKey: false },
);

export const Order = mongoose.model("Order", orderSchema);
