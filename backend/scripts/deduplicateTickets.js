/**
 * deduplicateTickets.js
 *
 * One-off cleanup script: for each (orderId, type) group of open tickets,
 * keep the OLDEST one (first created) and delete all newer duplicates.
 *
 * "Open" = resolution is null.
 *
 * Run from the backend folder:
 *   node scripts/deduplicateTickets.js
 */

import mongoose from "mongoose";
import { config } from "dotenv";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(__dirname, "../.env") });

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error("ERROR: MONGODB_URI not set in .env");
  process.exit(1);
}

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
const SupportEvent = mongoose.model("SupportEvent", supportEventSchema);

async function run() {
  await mongoose.connect(MONGODB_URI);
  console.log("Connected to MongoDB\n");

  // Find all open tickets grouped by orderId + type
  const groups = await SupportEvent.aggregate([
    { $match: { resolution: null } },
    { $sort: { createdAt: 1 } }, // oldest first
    {
      $group: {
        _id: { orderId: "$orderId", type: "$type" },
        tickets: {
          $push: { _id: "$_id", eventId: "$eventId", createdAt: "$createdAt" },
        },
      },
    },
    { $match: { "tickets.1": { $exists: true } } }, // only groups with 2+ tickets
  ]);

  if (groups.length === 0) {
    console.log("No duplicate open tickets found. Database is clean.");
    await mongoose.disconnect();
    return;
  }

  let totalDeleted = 0;

  for (const group of groups) {
    const { orderId, type } = group._id;
    const [keep, ...duplicates] = group.tickets; // oldest is first (sorted above)

    console.log(`\nGroup: orderId=${orderId}, type=${type}`);
    console.log(`  Keeping : ${keep.eventId} (created: ${keep.createdAt})`);
    console.log(`  Deleting: ${duplicates.map((d) => d.eventId).join(", ")}`);

    const idsToDelete = duplicates.map((d) => d._id);
    const result = await SupportEvent.deleteMany({ _id: { $in: idsToDelete } });
    totalDeleted += result.deletedCount;
  }

  console.log(
    `\nDone. Removed ${totalDeleted} duplicate ticket(s) across ${groups.length} group(s).`,
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
