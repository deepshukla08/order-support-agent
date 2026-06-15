# Tools

## Data Lookup Tools

### userTools.js

- `getUserByContact({ email, phone })` — look up user by email or phone
- `getUserById(userId)` — look up user by ID

### orderTools.js

- `getOrderById(orderId)` — fetch order by order ID
- `getOrdersByUserId(userId)` — fetch all orders for a user
- `isWithinReturnWindow(order)` — check if order is within 30-day return window

### shipmentTools.js

- `getShipmentByOrderId(orderId)` — fetch shipment tracking info

---

## Action Tools

### actionTools.js

- `cancelOrder(orderId)` — cancels order if status is "processing"
- `createRefundRequest(orderId)` — creates a refund request ticket
- `createReturnRequest(orderId)` — creates a return request ticket
- `updateShippingAddress(orderId, address)` — updates address if order is "processing"
- `resendInvoice(orderId)` — sends invoice to email on file (mock)
- `createSupportTicket(data)` — creates a generic escalation ticket

---

## Business Rules

| Situation                          | Action                          |
| ---------------------------------- | ------------------------------- |
| Status = processing                | Cancellation allowed            |
| Status = shipped                   | Cancellation NOT allowed        |
| Status = delivered, within 30 days | Return/refund allowed           |
| Status = cancelled                 | Do not cancel again             |
| orderId missing                    | Ask customer for order ID       |
| Order not found                    | Ask customer to confirm details |
| Damaged/wrong item                 | Create support ticket           |
