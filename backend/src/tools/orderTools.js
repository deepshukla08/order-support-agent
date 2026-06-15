import { Order } from "../db/models/Order.js";

/**
 * Get order by orderId.
 * @param {string} orderId
 * @returns {Promise<object|null>}
 */
export async function getOrderById(orderId) {
  return Order.findOne({ orderId }).lean();
}

/**
 * Get all orders for a user.
 * @param {string} userId
 * @returns {Promise<object[]>}
 */
export async function getOrdersByUserId(userId) {
  return Order.find({ userId }).lean();
}

/**
 * Check if an order is within its return window.
 * Pure utility — no DB call needed.
 * @param {object} order
 * @returns {boolean}
 */
export function isWithinReturnWindow(order) {
  if (!order.deliveredAt) return false;
  const deliveredDate = new Date(order.deliveredAt);
  const windowMs = (order.returnWindowDays ?? 30) * 24 * 60 * 60 * 1000;
  return Date.now() - deliveredDate.getTime() <= windowMs;
}
