/**
 * seed.js
 *
 * Inserts mock data into MongoDB.
 * Run with: npm run seed
 *
 * Idempotent: clears existing collections before inserting.
 */

import "dotenv/config";
import mongoose from "mongoose";
import { User } from "./models/User.js";
import { Order } from "./models/Order.js";
import { Shipment } from "./models/Shipment.js";
import { SupportEvent } from "./models/SupportEvent.js";
import { mockUsers } from "../data/mockUsers.js";
import { mockOrders } from "../data/mockOrders.js";
import { mockShipments } from "../data/mockShipments.js";
import { mockSupportEvents } from "../data/mockSupportEvents.js";

async function seed() {
  if (!process.env.MONGODB_URI) {
    console.error(
      "MONGODB_URI is not set. Copy .env.example to .env and add your URI.",
    );
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected.");

  // Clear existing data
  console.log("Clearing existing collections...");
  await Promise.all([
    User.deleteMany({}),
    Order.deleteMany({}),
    Shipment.deleteMany({}),
    SupportEvent.deleteMany({}),
  ]);

  // Insert fresh data
  console.log("Inserting seed data...");
  const [users, orders, shipments, events] = await Promise.all([
    User.insertMany(mockUsers),
    Order.insertMany(mockOrders),
    Shipment.insertMany(mockShipments),
    SupportEvent.insertMany(mockSupportEvents),
  ]);

  console.log(`✓ ${users.length} users inserted`);
  console.log(`✓ ${orders.length} orders inserted`);
  console.log(`✓ ${shipments.length} shipments inserted`);
  console.log(`✓ ${events.length} support events inserted`);

  await mongoose.disconnect();
  console.log("Done. Database seeded successfully.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
