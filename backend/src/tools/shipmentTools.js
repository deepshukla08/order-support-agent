import { Shipment } from "../db/models/Shipment.js";

/**
 * Get shipment by orderId.
 * @param {string} orderId
 * @returns {Promise<object|null>}
 */
export async function getShipmentByOrderId(orderId) {
  return Shipment.findOne({ orderId }).lean();
}
