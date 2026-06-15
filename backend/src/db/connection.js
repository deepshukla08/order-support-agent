import mongoose from "mongoose";
import { logger } from "../utils/logger.js";

let connected = false;

export async function connectDB() {
  if (connected) return;
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not set in environment variables.");
  }
  await mongoose.connect(process.env.MONGODB_URI);
  connected = true;
  logger.info("[MongoDB] Connected successfully");
}

export async function disconnectDB() {
  if (!connected) return;
  await mongoose.disconnect();
  connected = false;
  logger.info("[MongoDB] Disconnected");
}
