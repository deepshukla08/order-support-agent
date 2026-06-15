import { User } from "../db/models/User.js";

/**
 * Look up a user by email or phone.
 * @param {{ email?: string, phone?: string }} params
 * @returns {Promise<object|null>}
 */
export async function getUserByContact({ email, phone }) {
  if (!email && !phone) return null;
  return User.findOne({
    $or: [
      ...(email ? [{ email: { $regex: new RegExp(`^${email}$`, "i") } }] : []),
      ...(phone ? [{ phone }] : []),
    ],
  }).lean();
}

/**
 * Look up a user by userId.
 * @param {string} userId
 * @returns {Promise<object|null>}
 */
export async function getUserById(userId) {
  return User.findOne({ userId }).lean();
}
