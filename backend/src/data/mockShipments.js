export const mockShipments = [
  {
    shipmentId: "SHIP-001",
    orderId: "ORD-101",
    carrier: "FedEx",
    trackingNumber: "FDX123456789",
    status: "delivered",
    estimatedDelivery: "2024-11-05T00:00:00Z",
    actualDelivery: "2024-11-05T14:00:00Z",
    events: [
      { timestamp: "2024-11-01T10:00:00Z", description: "Order picked up" },
      {
        timestamp: "2024-11-03T08:00:00Z",
        description: "In transit - Chicago hub",
      },
      { timestamp: "2024-11-05T14:00:00Z", description: "Delivered" },
    ],
  },
  {
    shipmentId: "SHIP-002",
    orderId: "ORD-103",
    carrier: "UPS",
    trackingNumber: "UPS987654321",
    status: "delivered",
    estimatedDelivery: "2024-10-25T00:00:00Z",
    actualDelivery: "2024-10-25T11:00:00Z",
    events: [
      { timestamp: "2024-10-20T14:00:00Z", description: "Order picked up" },
      { timestamp: "2024-10-23T09:00:00Z", description: "In transit" },
      { timestamp: "2024-10-25T11:00:00Z", description: "Delivered" },
    ],
  },
  {
    shipmentId: "SHIP-003",
    orderId: "ORD-104",
    carrier: "USPS",
    trackingNumber: "USPS112233445",
    status: "in_transit",
    estimatedDelivery: "2024-12-14T00:00:00Z",
    actualDelivery: null,
    events: [
      { timestamp: "2024-12-08T12:00:00Z", description: "Order picked up" },
      {
        timestamp: "2024-12-10T07:00:00Z",
        description: "In transit - St. Louis hub",
      },
    ],
  },
];
