import { Order } from "../db/models/Order.js";
import { SupportEvent } from "../db/models/SupportEvent.js";

// ─── Internal helpers ─────────────────────────────────────────────────────────

/**
 * Returns an existing open (unresolved) ticket for the given orderId + type.
 * A ticket is "open" when resolution === null.
 */
async function findOpenTicket(orderId, type) {
  if (!orderId) return null;
  return SupportEvent.findOne({ orderId, type, resolution: null }).lean();
}

// ─── Read ─────────────────────────────────────────────────────────────────────

/**
 * Get support event history for an order.
 * @param {string} orderId
 * @returns {Promise<object[]>}
 */
export async function getSupportHistoryByOrderId(orderId) {
  return SupportEvent.find({ orderId }).lean();
}

// ─── Write ────────────────────────────────────────────────────────────────────

/**
 * Cancel an order. Only allowed if status is "processing".
 */
export async function cancelOrder(orderId) {
  const order = await Order.findOne({ orderId }).lean();
  if (!order) return { success: false, message: `Order ${orderId} not found.` };
  if (order.status === "cancelled") {
    return {
      success: false,
      message: `Order ${orderId} is already cancelled.`,
    };
  }
  if (order.status !== "processing") {
    return {
      success: false,
      message: `Order ${orderId} cannot be cancelled — it is already ${order.status}.`,
    };
  }
  await Order.updateOne(
    { orderId },
    { status: "cancelled", paymentStatus: "refunded" },
  );
  return {
    success: true,
    message: `Order ${orderId} has been successfully cancelled and a refund has been initiated.`,
  };
}

/**
 * Create a refund request.
 */
export async function createRefundRequest(orderId) {
  const order = await Order.findOne({ orderId }).lean();
  if (!order) return { success: false, message: `Order ${orderId} not found.` };

  // Deduplication — don't create another if one is already open
  const existing = await findOpenTicket(orderId, "refund_request");
  if (existing) {
    return {
      success: false,
      alreadyExists: true,
      message: `A refund request is already open for order ${orderId} (ticket ${existing.eventId}). Our team is currently reviewing it — no need to raise a new one.`,
      ticketId: existing.eventId,
    };
  }

  const ticket = new SupportEvent({
    eventId: `EVT-${Date.now()}`,
    orderId,
    userId: order.userId,
    type: "refund_request",
    description: `Refund request created for order ${orderId}.`,
    createdAt: new Date().toISOString(),
  });
  await ticket.save();
  return {
    success: true,
    message: `Refund request created for order ${orderId}. Our team will process it within 3-5 business days.`,
    ticketId: ticket.eventId,
  };
}

/**
 * Create a return request.
 */
export async function createReturnRequest(orderId) {
  const order = await Order.findOne({ orderId }).lean();
  if (!order) return { success: false, message: `Order ${orderId} not found.` };

  // Deduplication — don't create another if one is already open
  const existing = await findOpenTicket(orderId, "return_request");
  if (existing) {
    return {
      success: false,
      alreadyExists: true,
      message: `A return request is already open for order ${orderId} (ticket ${existing.eventId}). Our team is currently reviewing it — no need to raise a new one.`,
      ticketId: existing.eventId,
    };
  }

  const ticket = new SupportEvent({
    eventId: `EVT-${Date.now()}`,
    orderId,
    userId: order.userId,
    type: "return_request",
    description: `Return request created for order ${orderId}.`,
    createdAt: new Date().toISOString(),
  });
  await ticket.save();
  return {
    success: true,
    message: `Return request created for order ${orderId}. You will receive a return label via email within 24 hours.`,
    ticketId: ticket.eventId,
  };
}

/**
 * Update shipping address. Only allowed if status is "processing".
 */
export async function updateShippingAddress(orderId, address) {
  const order = await Order.findOne({ orderId }).lean();
  if (!order) return { success: false, message: `Order ${orderId} not found.` };
  if (order.status !== "processing") {
    return {
      success: false,
      message: `Shipping address cannot be changed — order ${orderId} is already ${order.status}.`,
    };
  }
  await Order.updateOne(
    { orderId },
    { shippingAddress: { ...order.shippingAddress, ...address } },
  );
  return {
    success: true,
    message: `Shipping address for order ${orderId} has been updated.`,
  };
}

/**
 * Resend invoice.
 */
export async function resendInvoice(orderId) {
  const order = await Order.findOne({ orderId }).lean();
  if (!order) return { success: false, message: `Order ${orderId} not found.` };
  return {
    success: true,
    message: `Invoice for order ${orderId} has been resent to the email on file.`,
  };
}

/**
 * Create a generic support ticket.
 */
export async function createSupportTicket(data) {
  // Deduplication — don't create another open support_ticket for the same order+type
  const ticketType = data.type ?? "support_ticket";
  if (data.orderId) {
    const existing = await findOpenTicket(data.orderId, ticketType);
    if (existing) {
      return {
        success: false,
        alreadyExists: true,
        message: `A ${ticketType.replace(/_/g, " ")} is already open for order ${data.orderId} (ticket ${existing.eventId}). Our team is reviewing it.`,
        ticketId: existing.eventId,
      };
    }
  }

  const ticket = new SupportEvent({
    eventId: `EVT-${Date.now()}`,
    type: ticketType,
    description: data.description ?? "General support ticket.",
    orderId: data.orderId ?? null,
    userId: data.userId ?? null,
    createdAt: new Date().toISOString(),
  });
  await ticket.save();
  return {
    success: true,
    message: `Support ticket created. A support agent will reach out within 24-48 hours.`,
    ticketId: ticket.eventId,
  };
}
